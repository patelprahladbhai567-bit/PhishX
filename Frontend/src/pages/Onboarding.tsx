import { useState, useEffect } from "react"
import { useSearchParams } from "react-router-dom"
import axios from "axios"
import "./Onboarding.css"

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000"

export default function Onboarding() {
  const [searchParams] = useSearchParams()
  
  const token = searchParams.get("token")
  const [currentStep, setCurrentStep] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [oauthRedirecting, setOauthRedirecting] = useState(false)
  
  // User info
  const [userEmail, setUserEmail] = useState("")
  
  // Step 1: Password & Pushover & Provider
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [pushoverUserKey, setPushoverUserKey] = useState("")
  const [selectedProvider, setSelectedProvider] = useState("")
  
  // Validate token on load
  useEffect(() => {
    if (!token) {
      setError("Invalid or missing magic link token. Please check your email link.")
      return
    }
    console.log("✅ Token found in URL:", token)
    // Verify token validity and get user info
    verifyToken()
  }, [token])

  // Verify token and show user info
  const verifyToken = async () => {
    try {
      const response = await axios.post(`${API_URL}/auth/onboard/verify-token`, { token })
      if (response.data.valid && response.data.user) {
        setUserEmail(response.data.user.email)
        setCurrentStep(1)
      } else {
        setError("Invalid or expired token. Please request a new invite.")
      }
    } catch (err) {
      console.error("Token verification error:", err)
      setError("Failed to verify token. Please check your email link.")
    }
  }
  
  // ==================
  // UNIFIED ONBOARDING: Complete all in one form
  // ==================
  const handleCompleteOnboarding = async () => {
    setLoading(true)
    setError("")
    
    // Validation
    if (!password || !confirmPassword) {
      setError("Password is required")
      setLoading(false)
      return
    }
    
    if (password !== confirmPassword) {
      setError("Passwords do not match")
      setLoading(false)
      return
    }
    
    if (password.length < 8) {
      setError("Password must be at least 8 characters")
      setLoading(false)
      return
    }

    if (!selectedProvider) {
      setError("Please select an email provider (Gmail or Outlook)")
      setLoading(false)
      return
    }
    
    try {
      console.log("📝 Submitting unified onboarding form...")
      console.log("   - Email Provider:", selectedProvider)
      console.log("   - Pushover Key:", pushoverUserKey ? "Yes" : "No")
      
      const response = await axios.post(`${API_URL}/auth/onboard`, {
        token,
        password,
        emailProvider: selectedProvider,
        ...(pushoverUserKey && { pushoverUserKey })
      })
      
      console.log("✅ Onboarding completed! OAuth response:", response.data)
      
      // Show success message
      setSuccess(`✅ Setup complete! Redirecting to ${selectedProvider} for authorization...`)
      
      // Get OAuth URL
      const oauthUrl = response.data.oauth?.authUrl
      if (!oauthUrl) {
        setError("Failed to get OAuth URL from server")
        setLoading(false)
        return
      }
      
      console.log("🔗 OAuth URL:", oauthUrl)
      
      // Show OAuth redirect notification
      setOauthRedirecting(true)
      
      // Store token for post-OAuth use
      localStorage.setItem("oauthTemp", response.data.sessionToken || "")
      
      // Wait a moment to show the notification, then redirect
      setTimeout(() => {
        console.log("🔐 Redirecting to OAuth provider...")
        window.location.href = oauthUrl
      }, 2000)
      
    } catch (err: any) {
      console.error("❌ Onboarding error:", err)
      setError(err.response?.data?.error || "Setup failed. Please try again.")
      setLoading(false)
    }
  }
  
  return (
    <div className="onboarding-container">
      <div className="onboarding-card">
        {/* Header */}
        <div className="onboarding-header">
          <h1>🔐 PhishX Account Setup</h1>
          <p>Complete your registration in one simple form</p>
        </div>
        
        {/* Error/Success Messages */}
        {error && (
          <div className="alert alert-error">
            <strong>Error:</strong> {error}
          </div>
        )}
        {success && (
          <div className="alert alert-success">
            {success}
          </div>
        )}
        
        {/* OAuth Redirecting Notification */}
        {oauthRedirecting && (
          <div className="alert alert-info">
            <div style={{ textAlign: "center" }}>
              <div style={{ marginBottom: "10px" }}>⏳ Opening {selectedProvider.toUpperCase()} authorization...</div>
              <div style={{ fontSize: "12px", color: "#666" }}>
                You will be redirected to {selectedProvider === "gmail" ? "Google" : "Microsoft"} to grant access permissions.
              </div>
              <div style={{ fontSize: "12px", color: "#666", marginTop: "8px" }}>
                If you're not redirected within 5 seconds, please check your popup blocker.
              </div>
            </div>
          </div>
        )}
        
        {/* STEP 1: Complete All Setup in One Form */}
        {currentStep === 1 && !oauthRedirecting && (
          <div className="step-content">
            <div className="step-header">
              <h2>📋 Complete Your Setup</h2>
              <p>Set password, choose email provider, and configure notifications</p>
            </div>
            
            {userEmail && (
              <div className="user-info-box">
                <div style={{ fontSize: "12px", color: "#666" }}>Account Email</div>
                <div style={{ fontWeight: "bold", fontSize: "16px" }}>{userEmail}</div>
              </div>
            )}
            
            <div className="step-body">
              {/* Password Section */}
              <div className="form-section">
                <h3>🔑 Set Password</h3>
                
                <div className="form-group">
                  <label htmlFor="password">Password *</label>
                  <input
                    id="password"
                    type="password"
                    placeholder="Minimum 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading || oauthRedirecting}
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="confirmPassword">Confirm Password *</label>
                  <input
                    id="confirmPassword"
                    type="password"
                    placeholder="Confirm your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={loading || oauthRedirecting}
                  />
                </div>
              </div>
              
              {/* Email Provider Section */}
              <div className="form-section">
                <h3>📧 Select Email Provider *</h3>
                <p style={{ fontSize: "12px", color: "#666", marginBottom: "15px" }}>
                  Choose your email provider - PhishX will scan your emails for threats
                </p>
                
                <div className="email-providers">
                  <div
                    className={`provider-card ${selectedProvider === "gmail" ? "selected" : ""}`}
                    onClick={() => {
                      setSelectedProvider("gmail")
                      setError("")
                    }}
                    style={{ cursor: "pointer" }}
                  >
                    <div className="provider-icon">📧</div>
                    <div className="provider-name">Gmail</div>
                    <div className="provider-desc">Google Account</div>
                    {selectedProvider === "gmail" && (
                      <div className="provider-check">✅</div>
                    )}
                  </div>
                  
                  <div
                    className={`provider-card ${selectedProvider === "outlook" ? "selected" : ""}`}
                    onClick={() => {
                      setSelectedProvider("outlook")
                      setError("")
                    }}
                    style={{ cursor: "pointer" }}
                  >
                    <div className="provider-icon">📧</div>
                    <div className="provider-name">Outlook</div>
                    <div className="provider-desc">Microsoft 365</div>
                    {selectedProvider === "outlook" && (
                      <div className="provider-check">✅</div>
                    )}
                  </div>
                </div>
              </div>
              
              {/* Pushover Section */}
              <div className="form-section">
                <h3>📱 Push Notifications (Optional)</h3>
                <p style={{ fontSize: "12px", color: "#666", marginBottom: "15px" }}>
                  Enable push notifications for critical threats. You can add this later in Settings.
                </p>
                
                <div className="form-group">
                  <label htmlFor="pushover">Pushover User Key</label>
                  <input
                    id="pushover"
                    type="text"
                    placeholder="Your Pushover user key (optional)"
                    value={pushoverUserKey}
                    onChange={(e) => setPushoverUserKey(e.target.value)}
                    disabled={loading || oauthRedirecting}
                  />
                  <small>
                    Get your key at{' '}
                    <a href="https://pushover.net/login" target="_blank" rel="noopener noreferrer">
                      pushover.net
                    </a>
                    . Can be skipped and configured later in Settings → Notifications.
                  </small>
                </div>
              </div>
            </div>
            
            <div className="step-footer">
              <button
                className="btn btn-primary btn-large"
                onClick={handleCompleteOnboarding}
                disabled={loading || oauthRedirecting || !selectedProvider}
              >
                {loading ? "⏳ Setting up..." : "➡️ Continue to Email Authorization"}
              </button>
              <p style={{ fontSize: "12px", color: "#999", marginTop: "10px", textAlign: "center" }}>
                After clicking, you'll be redirected to {selectedProvider ? selectedProvider.toUpperCase() : "your email provider"} to authorize access
              </p>
            </div>
          </div>
        )}
        
        {/* OAuth Redirecting State */}
        {oauthRedirecting && (
          <div className="step-content">
            <div className="oauth-redirect-screen">
              <div className="spinner"></div>
              <h2>Opening {selectedProvider.toUpperCase()} Authorization...</h2>
              <p>
                A new window is opening for you to authorize PhishX to access your {selectedProvider.toUpperCase()} account.
              </p>
              <div className="oauth-instructions">
                <h3>What to do next:</h3>
                <ol>
                  <li>Log in with your {selectedProvider.toUpperCase()} credentials (if prompted)</li>
                  <li>Review the permissions PhishX is requesting</li>
                  <li>Click "Allow" or "Approve" to grant access</li>
                  <li>You'll be automatically returned here to complete setup</li>
                </ol>
              </div>
              <p style={{ color: "#f93b1d", marginTop: "20px" }}>
                ⚠️ Did not redirect? Popup may be blocked. Check your browser's popup blocker settings.
              </p>
            </div>
          </div>
        )}
        
        {/* Completion State */}
        {currentStep > 1 && !oauthRedirecting && (
          <div className="step-content">
            <div className="completion-message">
              <div className="success-icon">✅</div>
              <h2>Email Authorization Complete!</h2>
              <p>Your account setup is complete.</p>
              <p>Redirecting to dashboard...</p>
            </div>
          </div>
        )}
        
        {/* Invalid Token State */}
        {currentStep === 0 && token && (
          <div className="step-content">
            <div className="error-screen">
              <div className="error-icon">❌</div>
              <h2>Invalid or Expired Link</h2>
              <p>The setup link in your email is no longer valid.</p>
              <p>Please request a new invitation from your administrator.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
