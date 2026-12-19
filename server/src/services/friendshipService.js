function getPairKey(firstUserId, secondUserId) {
  return [String(firstUserId), String(secondUserId)].sort().join(':')
}

module.exports = { getPairKey }
