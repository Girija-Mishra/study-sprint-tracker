import AuthForm from './AuthForm'

function SignupPage({ onSignup, onSwitchToLogin }) {
  return <AuthForm mode="signup" onSubmit={onSignup} onSwitch={onSwitchToLogin} />
}

export default SignupPage
