import { useState } from 'react'

function SessionForm({ initialValues, onSave, onCancel }) {
  const [formValues, setFormValues] = useState(() => ({
    subject: initialValues?.subject ?? '',
    goal: initialValues?.goal ?? '',
    date: initialValues?.date ?? '',
    duration: initialValues?.duration?.toString() ?? '',
    status: initialValues?.status ?? '',
  }))
  const [errors, setErrors] = useState({})

  function handleChange(event) {
    const { name, value } = event.target

    setFormValues((previousValues) => ({
      ...previousValues,
      [name]: value,
    }))

    if (errors[name]) {
      setErrors((previousErrors) => ({
        ...previousErrors,
        [name]: '',
      }))
    }
  }

  function handleSubmit(event) {
    event.preventDefault()

    const newErrors = {}
    const duration = Number(formValues.duration)

    if (!formValues.subject.trim()) {
      newErrors.subject = 'Enter a subject.'
    }

    if (!formValues.goal.trim()) {
      newErrors.goal = 'Enter a study goal.'
    }

    if (!formValues.date) {
      newErrors.date = 'Choose a date.'
    }

    if (!formValues.duration || !Number.isFinite(duration) || duration <= 0) {
      newErrors.duration = 'Enter a duration greater than zero.'
    }

    if (!formValues.status) {
      newErrors.status = 'Choose a status.'
    }

    setErrors(newErrors)

    if (Object.keys(newErrors).length > 0) {
      return
    }

    onSave({
      subject: formValues.subject.trim(),
      goal: formValues.goal.trim(),
      date: formValues.date,
      duration,
      status: formValues.status,
    })
  }

  return (
    <form className="session-form" onSubmit={handleSubmit} noValidate>
      <div className="form-field">
        <label htmlFor="subject">Subject</label>
        <input
          id="subject"
          name="subject"
          type="text"
          value={formValues.subject}
          onChange={handleChange}
        />
        {errors.subject && <p className="error-message">{errors.subject}</p>}
      </div>

      <div className="form-field">
        <label htmlFor="goal">Goal</label>
        <input
          id="goal"
          name="goal"
          type="text"
          value={formValues.goal}
          onChange={handleChange}
        />
        {errors.goal && <p className="error-message">{errors.goal}</p>}
      </div>

      <div className="form-field">
        <label htmlFor="date">Date</label>
        <input
          id="date"
          name="date"
          type="date"
          value={formValues.date}
          onChange={handleChange}
        />
        {errors.date && <p className="error-message">{errors.date}</p>}
      </div>

      <div className="form-field">
        <label htmlFor="duration">Duration (minutes)</label>
        <input
          id="duration"
          name="duration"
          type="number"
          value={formValues.duration}
          onChange={handleChange}
        />
        {errors.duration && (
          <p className="error-message">{errors.duration}</p>
        )}
      </div>

      <div className="form-field">
        <label htmlFor="status">Status</label>
        <select
          id="status"
          name="status"
          value={formValues.status}
          onChange={handleChange}
        >
          <option value="">Choose a status</option>
          <option value="Completed">Completed</option>
          <option value="In Progress">In Progress</option>
          <option value="Pending">Pending</option>
        </select>
        {errors.status && <p className="error-message">{errors.status}</p>}
      </div>

      <div className="form-actions">
        <button type="submit">Save Session</button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export default SessionForm