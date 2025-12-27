import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'

export default function OAuthCallback() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const provider = searchParams.get('provider')
  const integrationId = searchParams.get('integrationId')
  const errorParam = searchParams.get('error')

  useEffect(() => {
    handleOAuthCallback()
  }, [])

  const handleOAuthCallback = async () => {
    try {
      // Check if there was an OAuth error
      if (errorParam) {
        setError(`Authorization failed: ${decodeURIComponent(errorParam)}`)
        setLoading(false)
        setTimeout(() => {
          navigate('/onboarding')
        }, 3000)
        return
      }

      if (!provider) {
        setError('Invalid callback: missing provider information')
        setLoading(false)
        return
      }

      console.log(`✅ ${provider.toUpperCase()} OAuth callback received`)
      console.log(`   Integration ID: ${integrationId}`)

      // Show success message
      setSuccess(
        `✅ ${provider.toUpperCase()} Authorization Successful!\n\nYour email account is now connected and email scanning is active.`
      )

      // Get token if stored
      const tempToken = localStorage.getItem('oauthTemp')
      if (tempToken) {
        localStorage.setItem('authToken', tempToken)
        localStorage.removeItem('oauthTemp')
      }

      // Redirect to dashboard after 3 seconds
      setTimeout(() => {
        navigate('/dashboard')
      }, 3000)
    } catch (err: any) {
      console.error('OAuth callback error:', err)
      setError(
        err.response?.data?.error || 'Failed to complete authorization. Please try again.'
      )
      setLoading(false)
    }
  }

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      <div
        style={{
          background: 'white',
          borderRadius: '16px',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
          padding: '60px 40px',
          textAlign: 'center',
          maxWidth: '500px',
          width: '90%',
        }}
      >
        {loading && (
          <>
            <div
              style={{
                width: '50px',
                height: '50px',
                border: '4px solid #f3f3f3',
                borderTop: '4px solid #667eea',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite',
                margin: '0 auto 20px',
              }}
            />
            <h2 style={{ margin: '0 0 10px 0', color: '#333' }}>
              Completing Authorization...
            </h2>
            <p style={{ color: '#666', margin: '10px 0' }}>
              Processing your {provider?.toUpperCase()} authorization
            </p>
          </>
        )}

        {success && !loading && (
          <>
            <div style={{ fontSize: '64px', margin: '0 0 20px 0' }}>✅</div>
            <h2 style={{ margin: '0 0 20px 0', color: '#333' }}>
              Authorization Successful!
            </h2>
            <p style={{ color: '#666', whiteSpace: 'pre-line', marginBottom: '20px' }}>
              {success}
            </p>
            <p style={{ color: '#999', fontSize: '14px' }}>
              Redirecting to dashboard in 3 seconds...
            </p>
          </>
        )}

        {error && !loading && (
          <>
            <div style={{ fontSize: '64px', margin: '0 0 20px 0' }}>❌</div>
            <h2 style={{ margin: '0 0 10px 0', color: '#d32f2f' }}>
              Authorization Failed
            </h2>
            <p style={{ color: '#666', marginBottom: '20px' }}>
              {error}
            </p>
            <button
              onClick={() => navigate('/onboarding')}
              style={{
                padding: '12px 30px',
                background: '#667eea',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '16px',
                fontWeight: 'bold',
              }}
            >
              Try Again
            </button>
          </>
        )}
      </div>

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  )
}
