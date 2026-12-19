import AuthForm from './AuthForm'

function LoginPage({ onLogin, onSwitchToSignup }) {
  return <AuthForm mode="login" onSubmit={onLogin} onSwitch={onSwitchToSignup} />
}

export default LoginPage
