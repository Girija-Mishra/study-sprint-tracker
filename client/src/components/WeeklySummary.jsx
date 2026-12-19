function WeeklySummary({ totalMinutes }) {
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60

  let studyTime = `${minutes} min`

  if (hours > 0 && minutes === 0) {
    studyTime = `${hours} hr`
  } else if (hours > 0) {
    studyTime = `${hours} hr ${minutes} min`
  }

  return (
    <section className="weekly-summary">
      <h2>This Week</h2>
      <p>{studyTime}</p>
    </section>
  )
}

export default WeeklySummary