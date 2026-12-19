const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {
  APPLY_CONFIRMATION,
  LEGACY_FILTER,
  RESTORE_CONFIRMATION,
  acquireLock,
  applyLegacyMigration,
  applyWithJournal,
  createVerifiedBackup,
  findBootstrapOwner,
  isOriginalOwnership,
  isTransactionUnavailable,
  parseArguments,
  restoreChanges,
} = require('../src/scripts/migrateLegacyOwnership')

function makeTempDirectory() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'study-sprint-test-'))
}

function makeDb(collections) {
  const byName = new Map(collections.map((collection) => [collection.collectionName, collection]))
  return {
    listCollections: () => ({
      toArray: async () => [...byName.keys()].map((name) => ({ name })),
    }),
    collection: (name) => byName.get(name),
  }
}

function makeCollection(name, docs) {
  return {
    collectionName: name,
    countDocuments: async (filter) => {
      if (!filter || Object.keys(filter).length === 0) return docs.length
      return docs.filter(
        (doc) => !Object.prototype.hasOwnProperty.call(doc, 'user') || doc.user == null,
      ).length
    },
    find: (filter) => ({
      toArray: async () =>
        docs.filter(
          (doc) => !Object.prototype.hasOwnProperty.call(doc, 'user') || doc.user == null,
        ),
    }),
    updateOne: async (filter, update) => {
      const doc = docs.find((item) => item._id === filter._id)
      if (!doc) return { matchedCount: 0 }

      const expectedOwner = filter.user
      if (
        expectedOwner !== undefined &&
        doc.user !== expectedOwner
      ) {
        return { matchedCount: 0 }
      }

      const needsUnowned =
        filter.$or &&
        (!Object.prototype.hasOwnProperty.call(doc, 'user') || doc.user == null)
      if (filter.$or && !needsUnowned) {
        return { matchedCount: 0 }
      }

      if (update.$set && Object.prototype.hasOwnProperty.call(update.$set, 'user')) {
        doc.user = update.$set.user
      }
      if (update.$unset && Object.prototype.hasOwnProperty.call(update.$unset, 'user')) {
        delete doc.user
      }
      return { matchedCount: 1, modifiedCount: 1 }
    },
    findOne: async ({ _id }) => {
      const doc = docs.find((item) => item._id === _id)
      return doc ? { ...doc } : null
    },
  }
}

test('migration defaults to dry-run and parses explicit confirmations', () => {
  assert.equal(parseArguments([]).apply, false)
  assert.equal(parseArguments([]).rollback, false)
  assert.equal(parseArguments([]).recover, false)

  const applied = parseArguments([
    '--apply',
    `--confirm=${APPLY_CONFIRMATION}`,
  ])
  assert.equal(applied.apply, true)
  assert.equal(applied.confirmation, APPLY_CONFIRMATION)

  const rollback = parseArguments([
    '--rollback',
    '--run=run-1',
    `--confirm=${RESTORE_CONFIRMATION}`,
  ])
  assert.equal(rollback.rollback, true)
  assert.equal(rollback.runId, 'run-1')
  assert.equal(rollback.confirmation, RESTORE_CONFIRMATION)
})

test('dry-run inventory reports total, owned and unowned without changing records', async () => {
  const docs = [
    { _id: 'owned', user: 'user-a' },
    { _id: 'missing' },
    { _id: 'null', user: null },
  ]
  const collection = makeCollection('studysessions', docs)
  const { inventory } = await require('../src/scripts/migrateLegacyOwnership').getInventory(
    makeDb([collection]),
  )

  assert.deepEqual(inventory.studysessions, {
    total: 3,
    owned: 1,
    unowned: 2,
  })
  assert.deepEqual(docs, [
    { _id: 'owned', user: 'user-a' },
    { _id: 'missing' },
    { _id: 'null', user: null },
  ])
})

test('invalid archive is rejected when Database Tools cannot read it', () => {
  const directory = makeTempDirectory()
  const archive = path.join(directory, 'backup.archive.gz')
  const calls = []

  try {
    assert.throws(
      () =>
        createVerifiedBackup({
          uri: 'mongodb://example/test',
          archivePath: archive,
          expectedDatabase: 'test',
          runCommand(command) {
            if (command === 'icacls') return ''
            calls.push(command)
            if (command === 'mongodump') {
              fs.writeFileSync(archive, 'archive')
            } else {
              throw new Error('invalid archive format')
            }
          },
        }),
      /Backup creation or verification failed/,
    )
    assert.deepEqual(calls, ['mongodump', 'mongorestore'])
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('empty archive fails without invoking the archive lister', () => {
  const directory = makeTempDirectory()
  const archive = path.join(directory, 'empty.archive.gz')
  const calls = []

  try {
    assert.throws(
      () =>
        createVerifiedBackup({
          uri: 'mongodb://example/test',
          archivePath: archive,
          expectedDatabase: 'test',
          runCommand(command) {
            if (command === 'icacls') return ''
            calls.push(command)
            if (command === 'mongodump') {
              fs.writeFileSync(archive, '')
            }
          },
        }),
      /Backup creation or verification failed/,
    )
    assert.deepEqual(calls, ['mongodump'])
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('incomplete archive listing is rejected when expected collections are absent', () => {
  const directory = makeTempDirectory()
  const archive = path.join(directory, 'incomplete.archive.gz')

  try {
    assert.throws(
      () =>
        createVerifiedBackup({
          uri: 'mongodb://example/test',
          archivePath: archive,
          expectedDatabase: 'test',
          expectedCollections: [
            'studysessions',
            'studyroadmaps',
            'studytimetables',
          ],
          runCommand(command) {
            if (command === 'icacls') return ''
            if (command === 'mongodump') {
              fs.writeFileSync(archive, 'archive')
              return ''
            }
            return 'reading metadata for test.studysessions from archive'
          },
        }),
      /Backup creation or verification failed/,
    )
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('valid archive listing confirms database and all expected collections', () => {
  const directory = makeTempDirectory()
  const archive = path.join(directory, 'verified.archive.gz')
  const commands = []
  let credentialDirectory

  try {
    const result = createVerifiedBackup({
      uri: 'mongodb://user:password@example/test',
      archivePath: archive,
      expectedDatabase: 'test',
      expectedCollections: [
        'studysessions',
        'studyroadmaps',
        'studytimetables',
      ],
      runCommand(command, args) {
        if (command === 'icacls') {
          assert.equal(args.includes('/inheritance:r'), true)
          return ''
        }
        commands.push({ command, args })
        const configArgument = args.find((argument) =>
          argument.startsWith('--config='),
        )
        if (configArgument) {
          credentialDirectory = path.dirname(
            configArgument.slice('--config='.length),
          )
        }
        if (command === 'mongodump') {
          const archiveArgument = args.find((argument) =>
            argument.startsWith('--archive='),
          )
          fs.writeFileSync(archiveArgument.slice('--archive='.length), 'backup')
          return ''
        }
        return [
          'reading metadata for test.studysessions from archive',
          'reading metadata for test.studyroadmaps from archive',
          'reading metadata for test.studytimetables from archive',
        ].join('\n')
      },
    })

    assert.equal(result, archive)
    const mongoTools = commands.filter(({ command }) =>
      ['mongodump', 'mongorestore'].includes(command),
    )
    assert.deepEqual(mongoTools.map(({ command }) => command), [
      'mongodump',
      'mongorestore',
    ])
    assert.equal(
      mongoTools.some(({ args }) =>
        args.some((argument) => argument.includes('password')),
      ),
      false,
    )
    assert.equal(
      mongoTools.every(({ args }) =>
        args.some((argument) => argument.startsWith('--config=')),
      ),
      true,
    )
    assert.equal(
      mongoTools[1].args.includes('--dryRun') &&
        mongoTools[1].args.includes('--verbose'),
      true,
    )
    assert.equal(fs.existsSync(credentialDirectory), false)
    assert.equal(fs.statSync(archive).size > 0, true)
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('backup creation failure prevents verification and subsequent work', () => {
  const directory = makeTempDirectory()
  const archive = path.join(directory, 'missing.archive.gz')
  const calls = []

  try {
    assert.throws(
      () =>
        createVerifiedBackup({
          uri: 'mongodb://example/test',
          archivePath: archive,
          expectedDatabase: 'test',
          runCommand(command) {
            if (command === 'icacls') return ''
            calls.push(command)
            throw new Error('mongodump unavailable')
          },
        }),
      /Backup creation or verification failed/,
    )
    assert.deepEqual(calls, ['mongodump'])
    assert.equal(fs.existsSync(archive), false)
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('migration does not acquire a lock or write records when backup fails', async () => {
  const docs = [{ _id: 'unowned' }]
  const collection = makeCollection('studysessions', docs)
  let locks = 0
  await assert.rejects(
    () =>
      applyLegacyMigration({
        db: makeDb([collection]),
        owner: { _id: 'bootstrap' },
        backup: async () => {
          throw new Error('backup failed')
        },
        lockCollection: {
          insertOne: async () => {
            locks += 1
          },
        },
      }),
    /backup failed/,
  )
  assert.equal(locks, 0)
  assert.equal(Object.prototype.hasOwnProperty.call(docs[0], 'user'), false)
})

test('journal is persisted before writes and partial failure restores previous state', async () => {
  const docs = [{ _id: 'first' }, { _id: 'second' }]
  let updateCalls = 0
  const collection = makeCollection('studysessions', docs)
  const originalUpdate = collection.updateOne
  collection.updateOne = async (...args) => {
    assert.equal(ledgerCreated, true)
    updateCalls += 1
    if (updateCalls === 2) return { matchedCount: 0, modifiedCount: 0 }
    return originalUpdate(...args)
  }

  let ledgerCreated = false
  const ledger = {
    status: 'applying',
    save: async () => {},
  }
  const migrationModel = {
    create: async (entry) => {
      ledgerCreated = true
      assert.equal(entry.status, 'applying')
      assert.equal(entry.changes.length, 2)
      return ledger
    },
  }

  await assert.rejects(
    () =>
      applyWithJournal({
        collections: [collection],
        owner: { _id: 'bootstrap' },
        runId: 'partial-run',
        recordsByCollection: { studysessions: docs },
        migrationModel,
      }),
    /changed ownership/,
  )

  assert.equal(ledgerCreated, true)
  assert.equal(ledger.status, 'rolled-back')
  assert.equal(Object.prototype.hasOwnProperty.call(docs[0], 'user'), false)
  assert.equal(Object.prototype.hasOwnProperty.call(docs[1], 'user'), false)
})

test('transaction-unavailable errors are identified for journaled recovery', () => {
  assert.equal(
    isTransactionUnavailable(
      Object.assign(new Error('Transaction numbers are only allowed on a replica set'), {
        code: 20,
      }),
    ),
    true,
  )
  assert.equal(isTransactionUnavailable(new Error('network timeout')), false)
})

test('transaction failure falls back to the persisted recovery journal', async () => {
  const docs = [{ _id: 'legacy' }]
  const lockDoc = { runId: null }
  let journalCalled = false
  const result = await applyLegacyMigration({
    db: makeDb([makeCollection('studysessions', docs)]),
    owner: { _id: 'bootstrap' },
    runId: 'standalone-run',
    backup: async () => 'verified-backup.archive.gz',
    lockCollection: {
      insertOne: async (document) => {
        lockDoc.runId = document.runId
      },
      findOne: async () => lockDoc.runId ? { ...lockDoc } : null,
      deleteOne: async () => {
        lockDoc.runId = null
      },
    },
    migrationModel: {
      findOne: async () => ({ status: 'applied' }),
    },
    startSession: async () => ({ endSession: async () => {} }),
    applyTransaction: async () => {
      const error = new Error('Transactions are not supported')
      error.code = 20
      throw error
    },
    applyJournal: async () => {
      journalCalled = true
      return {
        runId: 'standalone-run',
        changedCount: 1,
        mode: 'journaled-recovery',
      }
    },
  })

  assert.equal(journalCalled, true)
  assert.equal(result.mode, 'journaled-recovery')
  assert.equal(result.backupPath, 'verified-backup.archive.gz')
  assert.equal(lockDoc.runId, null)
})

test('repeated migration is a no-op after records have an owner', async () => {
  const docs = [{ _id: 'record', user: 'bootstrap' }]
  let backupCalls = 0
  let lockCalls = 0
  const result = await applyLegacyMigration({
    db: makeDb([makeCollection('studysessions', docs)]),
    owner: { _id: 'different-bootstrap' },
    backup: async () => {
      backupCalls += 1
    },
    lockCollection: {
      insertOne: async () => {
        lockCalls += 1
      },
    },
  })

  assert.equal(result.mode, 'no-op')
  assert.equal(result.changedCount, 0)
  assert.equal(backupCalls, 0)
  assert.equal(lockCalls, 0)
  assert.equal(docs[0].user, 'bootstrap')
})

test('concurrent migration lock allows only one active run', async () => {
  let held = false
  const lock = {
    insertOne: async () => {
      if (held) {
        const error = new Error('duplicate key')
        error.code = 11000
        throw error
      }
      held = true
    },
  }

  const attempts = await Promise.allSettled([
    acquireLock(lock, 'run-a'),
    acquireLock(lock, 'run-b'),
  ])
  assert.equal(attempts.filter((attempt) => attempt.status === 'fulfilled').length, 1)
  assert.equal(attempts.filter((attempt) => attempt.status === 'rejected').length, 1)
})

test('rollback restores exactly missing and explicit-null ownership states', async () => {
  const docs = [
    { _id: 'missing', user: 'bootstrap' },
    { _id: 'null', user: 'bootstrap' },
  ]
  const collection = makeCollection('studysessions', docs)
  const conflicts = await restoreChanges(
    [
      {
        collectionName: 'studysessions',
        recordId: 'missing',
        previousUserPresent: false,
      },
      {
        collectionName: 'studysessions',
        recordId: 'null',
        previousUserPresent: true,
        previousUser: null,
      },
    ],
    [collection],
    'bootstrap',
  )

  assert.deepEqual(conflicts, [])
  assert.equal(Object.prototype.hasOwnProperty.call(docs[0], 'user'), false)
  assert.equal(Object.prototype.hasOwnProperty.call(docs[1], 'user'), true)
  assert.equal(docs[1].user, null)
})

test('rollback refuses to overwrite a changed owner or claim a missing record restored', async () => {
  const docs = [
    { _id: 'changed-owner', user: 'another-user' },
  ]
  const conflicts = await restoreChanges(
    [
      {
        collectionName: 'studysessions',
        recordId: 'changed-owner',
        previousUserPresent: false,
      },
      {
        collectionName: 'studysessions',
        recordId: 'deleted',
        previousUserPresent: false,
      },
    ],
    [makeCollection('studysessions', docs)],
    'bootstrap',
  )

  assert.deepEqual(conflicts.sort(), ['changed-owner', 'deleted'])
  assert.equal(docs[0].user, 'another-user')
})

test('bootstrap identity must match the oldest normalized user', async () => {
  const oldest = { _id: 'first', email: 'first@example.com' }
  const userModel = {
    findOne(query) {
      if (query.email) return Promise.resolve(oldest)
      return {
        sort() {
          return {
            select: async () => oldest,
          }
        },
      }
    },
  }

  const owner = await findBootstrapOwner(' FIRST@example.com ', userModel)
  assert.equal(owner._id, 'first')

  await assert.rejects(
    () => findBootstrapOwner('second@example.com', {
      ...userModel,
      findOne(query) {
        if (query.email) return Promise.resolve({ _id: 'second', email: 'second@example.com' })
        return {
          sort: () => ({
            select: async () => oldest,
          }),
        }
      },
    }),
    /not the first account/,
  )
})

test('transaction-ledger recovery state values remain distinct', () => {
  assert.equal(RESTORE_CONFIRMATION, 'RESTORE_LEGACY_OWNERSHIP')
  assert.equal(
    isOriginalOwnership({ _id: 'null', user: null }, {
      previousUserPresent: true,
      previousUser: null,
    }),
    true,
  )
  assert.equal(
    isOriginalOwnership({}, {
      previousUserPresent: true,
      previousUser: null,
    }),
    false,
  )
})
