require('dotenv').config({
  path: require('path').join(__dirname, '..', '..', '.env'),
})

const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const mongoose = require('mongoose')
mongoose.set('autoIndex', false)

const StudySession = require('../models/StudySession')
const User = require('../models/User')
const OwnershipMigration = require('../models/OwnershipMigration')
const OwnershipMigrationLock = require('../models/OwnershipMigrationLock')

const LEGACY_FILTER = {
  $or: [{ user: { $exists: false } }, { user: null }],
}
const COLLECTION_NAMES = [
  StudySession.collection.name,
  'studyroadmaps',
  'studytimetables',
]
const LOCK_ID = 'legacy-ownership-migration'
const APPLY_CONFIRMATION = 'ASSIGN_LEGACY_TO_BOOTSTRAP_OWNER'
const RESTORE_CONFIRMATION = 'RESTORE_LEGACY_OWNERSHIP'
const REPOSITORY_ROOT = path.resolve(__dirname, '..', '..', '..')
const MAX_LEDGER_BYTES = 10 * 1024 * 1024

function runMongoTool(command, args) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 120000,
  })

  if (result.error || result.status !== 0) {
    throw new Error(`${command} failed.`)
  }

  return `${result.stdout || ''}\n${result.stderr || ''}`
}

function getDatabaseName(uri) {
  let databaseName
  try {
    databaseName = decodeURIComponent(new URL(uri).pathname.replace(/^\/+/, ''))
      .split('/')[0]
  } catch {
    throw new Error('MONGO_URI is not a valid MongoDB URI.')
  }

  if (!databaseName) {
    throw new Error('MONGO_URI must include the expected database name.')
  }

  return databaseName
}

function protectCredentialDirectory(directory, runCommand, fileSystem) {
  fileSystem.chmodSync(directory, 0o700)

  if (process.platform !== 'win32') {
    return
  }

  const username = process.env.USERNAME
  const domain = process.env.USERDOMAIN
  if (!username) {
    throw new Error('Could not determine the current Windows user for ACL setup.')
  }

  const principal = domain ? `${domain}\\${username}` : username
  runCommand('icacls', [
    directory,
    '/inheritance:r',
    '/grant:r',
    `${principal}:(OI)(CI)F`,
    'SYSTEM:(OI)(CI)F',
  ])
}

function verifyArchiveListing(output, databaseName, expectedCollections) {
  const listing = Buffer.isBuffer(output) ? output.toString('utf8') : String(output || '')
  const missing = expectedCollections
    .map((collectionName) => `${databaseName}.${collectionName}`)
    .filter((namespace) => !listing.includes(namespace))

  if (missing.length) {
    throw new Error(
      `Backup archive is incomplete; required namespace listing is missing: ${missing.join(', ')}.`,
    )
  }
}

function parseArguments(argv) {
  const result = {
    apply: argv.includes('--apply'),
    rollback: argv.includes('--rollback'),
    recover: argv.includes('--recover'),
  }

  for (const argument of argv) {
    if (argument.startsWith('--confirm=')) {
      result.confirmation = argument.slice('--confirm='.length)
    }
    if (argument.startsWith('--run=')) {
      result.runId = argument.slice('--run='.length)
    }
  }

  return result
}

function sameValue(left, right) {
  if (left && typeof left.equals === 'function') {
    return left.equals(right)
  }
  if (right && typeof right.equals === 'function') {
    return right.equals(left)
  }
  return left === right
}

function isOriginalOwnership(record, change) {
  const present = Object.prototype.hasOwnProperty.call(record, 'user')
  if (present !== change.previousUserPresent) {
    return false
  }
  return !present || sameValue(record.user, change.previousUser)
}

async function inventoryCollection(collection) {
  const total = await collection.countDocuments({})
  const unowned = await collection.countDocuments(LEGACY_FILTER)

  return { total, owned: total - unowned, unowned }
}

async function getCollections(db) {
  const existing = new Set(
    (await db.listCollections({}, { nameOnly: true }).toArray()).map(
      (collection) => collection.name,
    ),
  )

  return COLLECTION_NAMES.filter((name) => existing.has(name)).map((name) =>
    db.collection(name),
  )
}

async function getInventory(db) {
  const collections = await getCollections(db)
  const inventory = {}

  for (const collection of collections) {
    inventory[collection.collectionName] = await inventoryCollection(collection)
  }

  return { collections, inventory }
}

function getBackupPath() {
  if (process.env.MIGRATION_BACKUP_PATH) {
    return path.resolve(process.env.MIGRATION_BACKUP_PATH)
  }

  const backupDirectory =
    process.env.MIGRATION_BACKUP_DIR ||
    path.join(require('node:os').tmpdir(), 'study-sprint-backups')
  const fileName = `study-sprint-${new Date()
    .toISOString()
    .replace(/[:.]/g, '-')}-${crypto.randomUUID()}.archive.gz`

  return path.join(path.resolve(backupDirectory), fileName)
}

function createVerifiedBackup({
  uri = process.env.MONGO_URI,
  archivePath = getBackupPath(),
  expectedDatabase = uri ? getDatabaseName(uri) : undefined,
  expectedCollections = ['studysessions'],
  runCommand = runMongoTool,
  fileSystem = fs,
} = {}) {
  if (!uri) {
    throw new Error('MONGO_URI is required to create a pre-migration backup.')
  }

  const resolvedPath = path.resolve(archivePath)
  const relativePath = path.relative(REPOSITORY_ROOT, resolvedPath)
  if (
    relativePath === '' ||
    (!relativePath.startsWith(`..${path.sep}`) &&
      relativePath !== '..' &&
      !path.isAbsolute(relativePath))
  ) {
    throw new Error('Backup archive must be stored outside the repository.')
  }
  if (fileSystem.existsSync(resolvedPath)) {
    throw new Error('Backup path already exists; choose a new path.')
  }

  fileSystem.mkdirSync(path.dirname(resolvedPath), {
    recursive: true,
    mode: 0o700,
  })

  const configDirectory = fileSystem.mkdtempSync(
    path.join(require('node:os').tmpdir(), 'study-sprint-mongotools-'),
  )
  const configPath = path.join(configDirectory, 'mongotools.yml')

  try {
    protectCredentialDirectory(configDirectory, runCommand, fileSystem)
    fileSystem.writeFileSync(
      configPath,
      `uri: ${JSON.stringify(uri)}\n`,
      { mode: 0o600 },
    )
    runCommand('mongodump', [
      `--config=${configPath}`,
      `--archive=${resolvedPath}`,
      '--gzip',
    ])

    const stats = fileSystem.statSync(resolvedPath)
    if (!stats.isFile() || stats.size <= 0) {
      throw new Error('Backup archive is missing or empty.')
    }

    const listing = runCommand(
      'mongorestore',
      [
        `--config=${configPath}`,
        `--archive=${resolvedPath}`,
        '--gzip',
        '--dryRun',
        '--verbose',
      ],
    )
    verifyArchiveListing(listing, expectedDatabase, expectedCollections)
  } catch (error) {
    throw new Error(
      `Backup creation or verification failed; no migration writes were made. ${error.message}`,
    )
  } finally {
    fileSystem.rmSync(configDirectory, { recursive: true, force: true })
  }

  return resolvedPath
}

async function findBootstrapOwner(email, userModel = User) {
  if (!email || typeof email !== 'string') {
    throw new Error(
      'Set BOOTSTRAP_OWNER_EMAIL to the normalized email of the intended first account.',
    )
  }

  const normalizedEmail = email.trim().toLowerCase()
  const owner = await userModel.findOne({ email: normalizedEmail })
  if (!owner || owner.email !== normalizedEmail) {
    throw new Error('Bootstrap owner account was not found or is not normalized.')
  }

  const firstUser = await userModel
    .findOne({})
    .sort({ createdAt: 1, _id: 1 })
    .select('_id email')
  if (!firstUser || firstUser._id.toString() !== owner._id.toString()) {
    throw new Error(
      'Configured bootstrap owner is not the first account in this database.',
    )
  }

  return owner
}

async function acquireLock(lockCollection, runId) {
  try {
    await lockCollection.insertOne({
      _id: LOCK_ID,
      runId,
      startedAt: new Date(),
    })
  } catch (error) {
    if (error.code === 11000) {
      throw new Error(
        'Another migration or an incomplete migration holds the lock. Inspect the migration ledger and use --recover only after review.',
      )
    }
    throw error
  }
}

async function releaseLock(lockCollection, runId) {
  await lockCollection.deleteOne({ _id: LOCK_ID, runId })
}

function toChanges(records, collectionName) {
  return records.map((record) => ({
    collectionName,
    recordId: record._id,
    previousUserPresent: Object.prototype.hasOwnProperty.call(record, 'user'),
    ...(Object.prototype.hasOwnProperty.call(record, 'user')
      ? { previousUser: record.user }
      : {}),
  }))
}

function ensureLedgerFits(changes) {
  const estimatedBytes = Buffer.byteLength(JSON.stringify(changes), 'utf8')
  if (estimatedBytes > MAX_LEDGER_BYTES) {
    throw new Error(
      'Migration is too large for one MongoDB ledger document; no records were changed.',
    )
  }
}

async function restoreChanges(changes, collections, ownerId, session) {
  const byName = new Map(collections.map((collection) => [collection.collectionName, collection]))
  const conflicts = []

  for (const change of changes) {
    const collection = byName.get(change.collectionName)
    if (!collection) {
      conflicts.push(change.recordId.toString())
      continue
    }

    const update = change.previousUserPresent
      ? { $set: { user: change.previousUser } }
      : { $unset: { user: '' } }
    const result = await collection.updateOne(
      { _id: change.recordId, user: ownerId },
      update,
      session ? { session } : undefined,
    )

    if (result.matchedCount === 0) {
      const current = await collection.findOne(
        { _id: change.recordId },
        session ? { session, projection: { user: 1 } } : { projection: { user: 1 } },
      )
      if (!current || !isOriginalOwnership(current, change)) {
        conflicts.push(change.recordId.toString())
      }
    }
  }

  return conflicts
}

async function applyWithTransaction({
  collections,
  owner,
  runId,
  recordsByCollection,
  session,
  migrationModel = OwnershipMigration,
}) {
  let migrationId
  await session.withTransaction(async () => {
    const changes = []
    for (const collection of collections) {
      changes.push(
        ...toChanges(
          recordsByCollection[collection.collectionName],
          collection.collectionName,
        ),
      )
    }
    ensureLedgerFits(changes)

    const ledger = await migrationModel.create(
      [
        {
          runId,
          collectionName: 'studysessions',
          bootstrapOwner: owner._id,
          status: 'applied',
          changes,
        },
      ],
      { session },
    )
    migrationId = ledger[0]._id

    for (const change of changes) {
      const collection = collections.find(
        (item) => item.collectionName === change.collectionName,
      )
      const update = await collection.updateOne(
        { _id: change.recordId, ...LEGACY_FILTER },
        { $set: { user: owner._id } },
        { session },
      )
      if (update.matchedCount !== 1) {
        throw new Error('A record changed ownership during migration; transaction aborted.')
      }
    }
  })

  return {
    runId,
    migrationId,
    changedCount: Object.values(recordsByCollection).reduce(
      (count, records) => count + records.length,
      0,
    ),
    mode: 'transaction',
  }
}

function isTransactionUnavailable(error) {
  const unavailableCodes = new Set([20, 303, 40573])
  const message = error && error.message ? error.message : ''

  return (
    unavailableCodes.has(error.code) ||
    error.codeName === 'OperationNotSupportedInTransaction' ||
    /Transaction numbers are only allowed|replica set member or mongos|transactions are not supported|operation is not supported in a transaction/i.test(
      message,
    )
  )
}

async function applyWithJournal({
  collections,
  owner,
  runId,
  recordsByCollection,
  migrationModel = OwnershipMigration,
}) {
  const changes = []
  for (const collection of collections) {
    changes.push(
      ...toChanges(
        recordsByCollection[collection.collectionName],
        collection.collectionName,
      ),
    )
  }
  ensureLedgerFits(changes)

  const ledger = await migrationModel.create({
    runId,
    collectionName: 'studysessions',
    bootstrapOwner: owner._id,
    status: 'applying',
    changes,
  })

  try {
    for (const change of changes) {
      const collection = collections.find(
        (item) => item.collectionName === change.collectionName,
      )
      const update = await collection.updateOne(
        { _id: change.recordId, ...LEGACY_FILTER },
        { $set: { user: owner._id } },
      )
      if (update.matchedCount !== 1) {
        throw new Error('A record changed ownership during migration.')
      }
    }

    ledger.status = 'applied'
    await ledger.save()
  } catch (error) {
    const conflicts = await restoreChanges(changes, collections, owner._id)
    ledger.status = conflicts.length ? 'recovery-required' : 'rolled-back'
    ledger.recoveryConflicts = conflicts
    await ledger.save()
    if (conflicts.length) {
      throw new Error(
        `Migration failed and recovery needs review for ${conflicts.length} changed record(s); lock retained.`,
      )
    }
    throw error
  }

  return {
    runId,
    migrationId: ledger._id,
    changedCount: changes.length,
    mode: 'journaled-recovery',
  }
}

async function applyLegacyMigration({
  db = mongoose.connection.db,
  owner,
  runId = crypto.randomUUID(),
  backup = createVerifiedBackup,
  lockCollection = OwnershipMigrationLock.collection,
  startSession = () => mongoose.startSession(),
  migrationModel = OwnershipMigration,
  applyTransaction = applyWithTransaction,
  applyJournal = applyWithJournal,
} = {}) {
  if (!owner) {
    throw new Error('A verified bootstrap owner is required.')
  }

  const { collections } = await getInventory(db)
  const recordsByCollection = {}
  for (const collection of collections) {
    recordsByCollection[collection.collectionName] = await collection
      .find(LEGACY_FILTER)
      .toArray()
  }
  const changedCount = Object.values(recordsByCollection).reduce(
    (count, records) => count + records.length,
    0,
  )

  if (changedCount === 0) {
    return { runId: null, changedCount: 0, mode: 'no-op' }
  }

  const backupPath = await backup({
    expectedDatabase: db.databaseName,
    expectedCollections: [
      'studysessions',
      ...collections
        .map((collection) => collection.collectionName)
        .filter((name) => ['studyroadmaps', 'studytimetables'].includes(name)),
    ],
  })
  await acquireLock(lockCollection, runId)

  try {
    if (typeof migrationModel.init === 'function') {
      await migrationModel.init()
    }
    if (typeof migrationModel.createIndexes === 'function') {
      await migrationModel.createIndexes()
    }

    const session = await startSession()
    try {
      try {
        const result = await applyTransaction({
          collections,
          owner,
          runId,
          recordsByCollection,
          session,
          migrationModel,
        })
        return { ...result, backupPath }
      } catch (error) {
        if (!isTransactionUnavailable(error)) {
          throw error
        }
      }
    } finally {
      await session.endSession()
    }

    const result = await applyJournal({
      collections,
      owner,
      runId,
      recordsByCollection,
      migrationModel,
    })
    return { ...result, backupPath }
  } finally {
    const currentLock = await lockCollection.findOne({ _id: LOCK_ID })
    if (currentLock && currentLock.runId === runId) {
      const ledger = await migrationModel.findOne({ runId })
      if (!ledger || ['applied', 'rolled-back'].includes(ledger.status)) {
        await releaseLock(lockCollection, runId)
      }
    }
  }
}

async function rollbackLegacyMigration({
  runId,
  confirmation,
  backup = createVerifiedBackup,
  db = mongoose.connection.db,
  lockCollection = OwnershipMigrationLock.collection,
  startSession = () => mongoose.startSession(),
} = {}) {
  if (!runId) {
    throw new Error('Provide --run=MIGRATION_RUN_ID for rollback.')
  }
  if (confirmation !== RESTORE_CONFIRMATION) {
    throw new Error(`Rollback requires --confirm=${RESTORE_CONFIRMATION}.`)
  }

  const ledger = await OwnershipMigration.findOne({ runId, status: 'applied' })
  if (!ledger) {
    throw new Error('Applied migration ledger was not found.')
  }

  try {
    const collections = await getCollections(db)
    const backupPath = await backup({
      expectedDatabase: db.databaseName,
      expectedCollections: [
        'studysessions',
        ...collections
          .map((collection) => collection.collectionName)
          .filter((name) => ['studyroadmaps', 'studytimetables'].includes(name)),
      ],
    })
    await acquireLock(lockCollection, runId)
    const session = await startSession()
    try {
      try {
        await session.withTransaction(async () => {
          const currentLedger = await OwnershipMigration.findOne({
            _id: ledger._id,
            status: 'applied',
          }).session(session)
          if (!currentLedger) {
            throw new Error('Migration ledger changed before rollback.')
          }

          const conflicts = await restoreChanges(
            currentLedger.changes,
            collections,
            currentLedger.bootstrapOwner,
            session,
          )
          if (conflicts.length) {
            throw new Error(
              `Rollback refused to overwrite ${conflicts.length} changed record(s).`,
            )
          }

          currentLedger.status = 'rolled-back'
          await currentLedger.save({ session })
        })
        return { runId, restoredCount: ledger.changes.length, backupPath }
      } catch (error) {
        if (!isTransactionUnavailable(error)) {
          throw error
        }
      }
    } finally {
      await session.endSession()
    }

    ledger.status = 'rolling-back'
    await ledger.save()
    const conflicts = await restoreChanges(
      ledger.changes,
      collections,
      ledger.bootstrapOwner,
    )
    if (conflicts.length) {
      ledger.status = 'recovery-required'
      ledger.recoveryConflicts = conflicts
      await ledger.save()
      throw new Error(
        `Rollback needs review for ${conflicts.length} changed record(s); lock retained.`,
      )
    }
    ledger.status = 'rolled-back'
    await ledger.save()

    return { runId, restoredCount: ledger.changes.length, backupPath }
  } finally {
    const currentLock = await lockCollection.findOne({ _id: LOCK_ID })
    if (currentLock && currentLock.runId === runId) {
      const currentLedger = await OwnershipMigration.findOne({ runId })
      if (
        currentLedger &&
        ['applied', 'rolled-back'].includes(currentLedger.status)
      ) {
        await releaseLock(lockCollection, runId)
      }
    }
  }
}

async function recoverLegacyMigration({
  runId,
  confirmation,
  backup = createVerifiedBackup,
  db = mongoose.connection.db,
  lockCollection = OwnershipMigrationLock.collection,
} = {}) {
  if (!runId || confirmation !== RESTORE_CONFIRMATION) {
    throw new Error(
      `Recovery requires --run=MIGRATION_RUN_ID --confirm=${RESTORE_CONFIRMATION}.`,
    )
  }

  const lock = await lockCollection.findOne({ _id: LOCK_ID })
  if (!lock || lock.runId !== runId) {
    throw new Error('No matching incomplete migration lock was found.')
  }
  const ledger = await OwnershipMigration.findOne({
    runId,
    status: { $in: ['applying', 'rolling-back', 'recovery-required'] },
  })
  if (!ledger) {
    throw new Error('No recoverable migration ledger was found.')
  }

  const collections = await getCollections(db)
  const backupPath = await backup({
    expectedDatabase: db.databaseName,
    expectedCollections: [
      'studysessions',
      ...collections
        .map((collection) => collection.collectionName)
        .filter((name) => ['studyroadmaps', 'studytimetables'].includes(name)),
    ],
  })
  const conflicts = await restoreChanges(
    ledger.changes,
    collections,
    ledger.bootstrapOwner,
  )
  if (conflicts.length) {
    ledger.status = 'recovery-required'
    ledger.recoveryConflicts = conflicts
    await ledger.save()
    throw new Error(
      `Recovery refused to overwrite ${conflicts.length} changed record(s); lock retained.`,
    )
  }

  ledger.status = 'rolled-back'
  ledger.recoveryConflicts = []
  await ledger.save()
  await releaseLock(lockCollection, runId)

  return { runId, restoredCount: ledger.changes.length, backupPath }
}

async function main() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is required.')
  }

  await mongoose.connect(process.env.MONGO_URI)
  try {
    const options = parseArguments(process.argv.slice(2))
    if (options.rollback) {
      const result = await rollbackLegacyMigration({
        runId: options.runId,
        confirmation: options.confirmation,
      })
      console.log(JSON.stringify({ success: true, mode: 'rollback', ...result }))
      return
    }
    if (options.recover) {
      const result = await recoverLegacyMigration({
        runId: options.runId,
        confirmation: options.confirmation,
      })
      console.log(JSON.stringify({ success: true, mode: 'recover', ...result }))
      return
    }

    const { collections, inventory } = await getInventory(mongoose.connection.db)
    console.log(JSON.stringify({
      success: true,
      mode: options.apply ? 'apply' : 'dry-run',
      inventory,
    }))

    if (!options.apply) {
      return
    }
    if (options.confirmation !== APPLY_CONFIRMATION) {
      throw new Error(`Live migration requires --confirm=${APPLY_CONFIRMATION}.`)
    }
    if (process.env.DATABASE_CHANGE_APPROVED !== 'YES') {
      throw new Error(
        'Set DATABASE_CHANGE_APPROVED=YES only after reviewing the verified backup and counts.',
      )
    }

    const owner = await findBootstrapOwner(process.env.BOOTSTRAP_OWNER_EMAIL)
    const result = await applyLegacyMigration({
      db: mongoose.connection.db,
      owner,
    })
    console.log(JSON.stringify({ success: true, mode: 'applied', ...result }))
  } finally {
    await mongoose.disconnect()
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(JSON.stringify({ success: false, message: error.message }))
    process.exitCode = 1
  })
}

module.exports = {
  APPLY_CONFIRMATION,
  COLLECTION_NAMES,
  LEGACY_FILTER,
  RESTORE_CONFIRMATION,
  acquireLock,
  applyLegacyMigration,
  applyWithJournal,
  createVerifiedBackup,
  ensureLedgerFits,
  findBootstrapOwner,
  getInventory,
  inventoryCollection,
  isTransactionUnavailable,
  isOriginalOwnership,
  parseArguments,
  recoverLegacyMigration,
  restoreChanges,
  rollbackLegacyMigration,
}
