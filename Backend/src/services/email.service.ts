import nodemailer from 'nodemailer'

// Create transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
})

export interface EmailOptions {
  to: string
  subject: string
  html: string
}

export async function sendEmail(options: EmailOptions) {
  try {
    // Check if credentials are available
    if (!process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
      console.warn('⚠️  SMTP credentials not configured. Email sending skipped.')
      console.warn(`   SMTP_USER: ${process.env.SMTP_USER ? '✓ Set' : '✗ Not set'}`)
      console.warn(`   SMTP_PASSWORD: ${process.env.SMTP_PASSWORD ? '✓ Set' : '✗ Not set'}`)
      return { success: false, error: 'SMTP credentials not configured' }
    }

    const mailOptions = {
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      ...options,
    }

    console.log(`📧 Sending email to: ${options.to}`)
    const info = await transporter.sendMail(mailOptions)
    console.log(`✅ Email sent successfully:`, info.messageId)
    return { success: true, messageId: info.messageId }
  } catch (error) {
    console.error('❌ Error sending email:', error instanceof Error ? error.message : error)
    return { success: false, error: error instanceof Error ? error.message : 'Unknown error' }
  }
}

export async function sendMagicLinkEmail(to: string, magicLink: string, userName?: string) {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 8px 8px 0 0; color: white; text-align: center;">
        <h1 style="margin: 0; font-size: 28px;">Welcome to PhishX</h1>
        <p style="margin: 10px 0 0 0; font-size: 14px; opacity: 0.9;">Email Security & Threat Detection</p>
      </div>
      
      <div style="background: white; padding: 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
        <p style="color: #333; font-size: 16px;">Hi ${userName || 'there'},</p>
        
        <p style="color: #555; font-size: 14px; line-height: 1.6;">
          Your admin has invited you to join PhishX. Click the button below to verify your email and complete your account setup.
        </p>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${magicLink}" 
             style="display: inline-block; padding: 14px 40px; background-color: #667eea; color: white; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px; transition: background-color 0.3s;">
            ✓ Verify & Activate Account
          </a>
        </div>
        
        <div style="background: #f8f9fa; padding: 15px; border-radius: 6px; margin: 20px 0; border-left: 4px solid #667eea;">
          <p style="margin: 0 0 10px 0; font-weight: bold; color: #333;">📋 Next Steps:</p>
          <ol style="margin: 5px 0; padding-left: 20px; color: #666; font-size: 13px;">
            <li>Click the button above to verify your email</li>
            <li>Fill in your password and optional Pushover key</li>
            <li>Select your email provider (Gmail or Outlook)</li>
            <li>Authorize access - you're done! ✅</li>
          </ol>
        </div>
        
        <p style="color: #999; font-size: 12px; margin: 20px 0;">
          <strong>⏰ This link expires in 15 minutes</strong>
        </p>
        
        <p style="color: #999; font-size: 12px; margin: 10px 0;">
          If you can't click the button, copy and paste this link:
        </p>
        <p style="background: #f5f5f5; padding: 10px; border-radius: 4px; word-break: break-all; font-size: 11px; color: #666; font-family: monospace;">
          ${magicLink}
        </p>
        
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
        
        <p style="color: #999; font-size: 11px; text-align: center;">
          If you didn't request this invitation, please ignore this email.
        </p>
      </div>
    </div>
  `

  return sendEmail({
    to,
    subject: '🔐 Verify Your Email - Join PhishX',
    html,
  })
}

export async function sendScanResultEmailToAdmin(
  adminEmail: string,
  scanResults: {
    totalScanned: number
    highRiskCount: number
    mediumRiskCount: number
    lowRiskCount: number
    topThreats: Array<{
      from: string
      subject: string
      riskLevel: string
    }>
    userRiskCounts?: Array<{
      userName: string
      userEmail: string
      highRiskCount: number
    }>
  }
) {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; background-color: #f5f5f5; padding: 20px; border-radius: 8px;">
      <h1 style="color: #333; border-bottom: 3px solid #007bff; padding-bottom: 10px;">📊 Email Scan Report</h1>
      
      <div style="background-color: #fff5f5; padding: 20px; border-radius: 6px; margin: 20px 0; border-left: 5px solid #dc3545;">
        <h2 style="color: #dc3545; margin: 0 0 10px 0;">🚨 HIGH RISK EMAILS DETECTED</h2>
        <p style="font-size: 36px; font-weight: bold; color: #dc3545; margin: 10px 0;">${scanResults.highRiskCount}</p>
        <p style="color: #666; margin: 0;">Requires immediate attention</p>
      </div>
      
      <div style="background-color: white; padding: 20px; border-radius: 6px; margin: 20px 0;">
        <h2 style="color: #555;">Scan Summary</h2>
        <table style="width: 100%; border-collapse: collapse;">
          <tr style="background-color: #f9f9f9;">
            <td style="padding: 12px; border: 1px solid #ddd; font-weight: bold;">Total Emails Scanned</td>
            <td style="padding: 12px; border: 1px solid #ddd; color: #007bff; font-weight: bold;">${scanResults.totalScanned}</td>
          </tr>
          <tr>
            <td style="padding: 12px; border: 1px solid #ddd; font-weight: bold;">🔴 High Risk</td>
            <td style="padding: 12px; border: 1px solid #ddd; color: #dc3545; font-weight: bold;">${scanResults.highRiskCount}</td>
          </tr>
          <tr style="background-color: #f9f9f9;">
            <td style="padding: 12px; border: 1px solid #ddd; font-weight: bold;">🟡 Medium Risk</td>
            <td style="padding: 12px; border: 1px solid #ddd; color: #ffc107; font-weight: bold;">${scanResults.mediumRiskCount}</td>
          </tr>
          <tr>
            <td style="padding: 12px; border: 1px solid #ddd; font-weight: bold;">🟢 Low Risk</td>
            <td style="padding: 12px; border: 1px solid #ddd; color: #28a745; font-weight: bold;">${scanResults.lowRiskCount}</td>
          </tr>
        </table>
      </div>

      <div style="background-color: white; padding: 20px; border-radius: 6px; margin: 20px 0;">
        <h2 style="color: #555;">📊 High Risk Emails by User</h2>
        ${scanResults.userRiskCounts && scanResults.userRiskCounts.length > 0 ? `
          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background-color: #f9f9f9;">
                <th style="padding: 12px; border: 1px solid #ddd; text-align: left;">User Name</th>
                <th style="padding: 12px; border: 1px solid #ddd; text-align: left;">Email</th>
                <th style="padding: 12px; border: 1px solid #ddd; text-align: center;">🔴 High Risk</th>
              </tr>
            </thead>
            <tbody>
              ${scanResults.userRiskCounts
                .filter(u => u.highRiskCount > 0)
                .map(user => `
                <tr>
                  <td style="padding: 12px; border: 1px solid #ddd; font-weight: bold;">${user.userName || 'Unknown'}</td>
                  <td style="padding: 12px; border: 1px solid #ddd;">${user.userEmail}</td>
                  <td style="padding: 12px; border: 1px solid #ddd; text-align: center; color: #dc3545; font-weight: bold;">${user.highRiskCount}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        ` : '<p style="color: #666;">No users with high risk emails.</p>'}
      </div>

      <div style="background-color: white; padding: 20px; border-radius: 6px; margin: 20px 0;">
        <h2 style="color: #555;">⚠️ Top Threats Detected</h2>
        ${scanResults.topThreats.length > 0 ? `
          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background-color: #007bff; color: white;">
                <th style="padding: 12px; border: 1px solid #0056b3; text-align: left;">From</th>
                <th style="padding: 12px; border: 1px solid #0056b3; text-align: left;">Subject</th>
                <th style="padding: 12px; border: 1px solid #0056b3; text-align: center;">Risk Level</th>
              </tr>
            </thead>
            <tbody>
              ${scanResults.topThreats.map(threat => `
                <tr style="background-color: ${threat.riskLevel === 'HIGH' ? '#fff5f5' : threat.riskLevel === 'MEDIUM' ? '#fffbf0' : '#f5fff5'};">
                  <td style="padding: 12px; border: 1px solid #ddd;">${threat.from}</td>
                  <td style="padding: 12px; border: 1px solid #ddd;">${threat.subject}</td>
                  <td style="padding: 12px; border: 1px solid #ddd; text-align: center;">
                    <span style="padding: 6px 12px; border-radius: 4px; background-color: ${
                      threat.riskLevel === 'HIGH' ? '#dc3545' : threat.riskLevel === 'MEDIUM' ? '#ffc107' : '#28a745'
                    }; color: white; font-weight: bold; display: inline-block;">
                      ${threat.riskLevel}
                    </span>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        ` : '<p style="color: #666;">No threats detected in this scan cycle.</p>'}
      </div>

      <div style="background-color: #e8f4f8; padding: 15px; border-radius: 6px; margin: 20px 0; border-left: 4px solid #17a2b8;">
        <p style="margin: 0; color: #555;">
          <strong>⏰ Report Generated:</strong> ${new Date().toLocaleString()}
        </p>
      </div>

      <hr style="border: none; border-top: 1px solid #ddd; margin: 20px 0;">
      <p style="color: #999; font-size: 12px; text-align: center;">
        This is an automated report from your Phishing Detection System
      </p>
    </div>
  `

  return sendEmail({
    to: adminEmail,
    subject: `📊 Email Scan Report - ${scanResults.totalScanned} Emails Scanned (${scanResults.highRiskCount} High Risk)`,
    html,
  })
}

export async function sendEmailDetectionReportToUser(
  userEmail: string,
  scanData: {
    from: string
    subject: string
    riskLevel: string
    riskScore: number
    keywords?: Array<{
      keyword: string
      count: number
    }>
    urls?: Array<{
      url: string
      suspicious: boolean
      reputation?: string
    }>
    vipSpoof?: boolean
    vipSpoofDetails?: {
      spoofedExecutive: string
      actualSender: string
      confidence: number
    }
    attachments?: Array<{
      filename: string
      riskScore: number
      suspicious: boolean
    }>
    customRuleMatches?: Array<{
      ruleId: string
      ruleName: string
      severity: string
    }>
  }
) {
  const riskColor = scanData.riskLevel === 'CRITICAL' ? '#8B0000' : 
                    scanData.riskLevel === 'HIGH' ? '#dc3545' : 
                    scanData.riskLevel === 'MEDIUM' ? '#ffc107' : '#28a745'
  
  const riskBgColor = scanData.riskLevel === 'CRITICAL' ? '#ffcccc' : 
                      scanData.riskLevel === 'HIGH' ? '#fff5f5' : 
                      scanData.riskLevel === 'MEDIUM' ? '#fffbf0' : '#f5fff5'

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 700px; margin: 0 auto; background-color: #f5f5f5; padding: 20px; border-radius: 8px;">
      <h1 style="color: #333; border-bottom: 3px solid #007bff; padding-bottom: 10px;">🔍 Email Security Scan Report</h1>
      
      <div style="background-color: ${riskBgColor}; padding: 20px; border-radius: 6px; margin: 20px 0; border-left: 5px solid ${riskColor};">
        <h2 style="color: ${riskColor}; margin: 0 0 15px 0;">Risk Assessment: ${scanData.riskLevel}</h2>
        
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 8px 0; font-weight: bold; width: 30%;">From:</td>
            <td style="padding: 8px 0; word-break: break-all;">${scanData.from}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: bold;">Subject:</td>
            <td style="padding: 8px 0; word-break: break-all;">${scanData.subject}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: bold;">Risk Score:</td>
            <td style="padding: 8px 0;">
              <span style="font-size: 24px; font-weight: bold; color: ${riskColor};">${scanData.riskScore}</span>/100
            </td>
          </tr>
        </table>
      </div>

      <div style="background-color: white; padding: 20px; border-radius: 6px; margin: 20px 0;">
        <h2 style="color: #555;">🔎 Detection Details</h2>
        
        ${scanData.keywords && scanData.keywords.length > 0 ? `
          <div style="margin-bottom: 15px;">
            <h3 style="color: #666; margin-top: 0;">🔤 Phishing Keywords Detected</h3>
            <ul style="margin: 10px 0; padding-left: 20px;">
              ${scanData.keywords.map(k => `<li><strong>${k.keyword}</strong> (found ${k.count} time${k.count > 1 ? 's' : ''})</li>`).join('')}
            </ul>
          </div>
        ` : ''}

        ${scanData.urls && scanData.urls.length > 0 ? `
          <div style="margin-bottom: 15px;">
            <h3 style="color: #666; margin-top: 0;">🔗 URLs Found</h3>
            <table style="width: 100%; border-collapse: collapse;">
              <tr style="background-color: #f9f9f9;">
                <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">URL</th>
                <th style="padding: 8px; border: 1px solid #ddd; text-align: center;">Status</th>
              </tr>
              ${scanData.urls.map(u => `
                <tr>
                  <td style="padding: 8px; border: 1px solid #ddd; word-break: break-all; font-size: 12px;">${u.url}</td>
                  <td style="padding: 8px; border: 1px solid #ddd; text-align: center;">
                    ${u.suspicious ? '⚠️ Suspicious' : '✓ Safe'}
                  </td>
                </tr>
              `).join('')}
            </table>
          </div>
        ` : ''}

        ${scanData.vipSpoof ? `
          <div style="margin-bottom: 15px; background-color: #fff5f5; padding: 12px; border-left: 3px solid #dc3545; border-radius: 3px;">
            <h3 style="color: #dc3545; margin-top: 0;">⚠️ VIP/Executive Spoofing Detected</h3>
            <p style="margin: 5px 0;"><strong>Spoofed Executive:</strong> ${scanData.vipSpoofDetails?.spoofedExecutive || 'Unknown'}</p>
            <p style="margin: 5px 0;"><strong>Actual Sender:</strong> ${scanData.vipSpoofDetails?.actualSender || 'Unknown'}</p>
            <p style="margin: 5px 0;"><strong>Confidence:</strong> ${scanData.vipSpoofDetails?.confidence || 0}%</p>
          </div>
        ` : ''}

        ${scanData.attachments && scanData.attachments.length > 0 ? `
          <div style="margin-bottom: 15px;">
            <h3 style="color: #666; margin-top: 0;">📎 Attachments Scanned</h3>
            <table style="width: 100%; border-collapse: collapse;">
              <tr style="background-color: #f9f9f9;">
                <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Filename</th>
                <th style="padding: 8px; border: 1px solid #ddd; text-align: center;">Risk</th>
              </tr>
              ${scanData.attachments.map(a => `
                <tr>
                  <td style="padding: 8px; border: 1px solid #ddd;">${a.filename}</td>
                  <td style="padding: 8px; border: 1px solid #ddd; text-align: center;">
                    ${a.suspicious ? `⚠️ ${a.riskScore}` : '✓ Safe'}
                  </td>
                </tr>
              `).join('')}
            </table>
          </div>
        ` : ''}

        ${scanData.customRuleMatches && scanData.customRuleMatches.length > 0 ? `
          <div style="margin-bottom: 15px;">
            <h3 style="color: #666; margin-top: 0;">🛡️ Custom Security Rules Matched</h3>
            <ul style="margin: 10px 0; padding-left: 20px;">
              ${scanData.customRuleMatches.map(r => `
                <li>
                  <strong>${r.ruleName}</strong> 
                  <span style="background-color: ${r.severity === 'HIGH' ? '#dc3545' : r.severity === 'MEDIUM' ? '#ffc107' : '#28a745'}; color: white; padding: 2px 8px; border-radius: 3px; font-size: 12px;">
                    ${r.severity}
                  </span>
                </li>
              `).join('')}
            </ul>
          </div>
        ` : ''}
      </div>

      <div style="background-color: white; padding: 20px; border-radius: 6px; margin: 20px 0;">
        <h2 style="color: #555;">✅ What You Should Do</h2>
        ${scanData.riskLevel === 'CRITICAL' || scanData.riskLevel === 'HIGH' ? `
          <ol style="margin: 10px 0; padding-left: 20px;">
            <li><strong>Do NOT click any links</strong> in this email</li>
            <li><strong>Do NOT download or open</strong> any attachments</li>
            <li><strong>Do NOT reply</strong> with any personal information</li>
            <li><strong>Report this email</strong> to your IT/Security team immediately</li>
            <li><strong>Delete this email</strong> after reporting</li>
          </ol>
        ` : `
          <p>This email appears to be safe based on our security analysis. However, always exercise caution with unexpected emails.</p>
        `}
      </div>

      <div style="background-color: #e8f4f8; padding: 15px; border-radius: 6px; margin: 20px 0; border-left: 4px solid #17a2b8;">
        <p style="margin: 0; color: #555; font-size: 12px;">
          <strong>⏰ Scan Time:</strong> ${new Date().toLocaleString()}
        </p>
      </div>

      <hr style="border: none; border-top: 1px solid #ddd; margin: 20px 0;">
      <p style="color: #999; font-size: 12px; text-align: center;">
        This is an automated security report from your Phishing Detection System
      </p>
    </div>
  `

  return sendEmail({
    to: userEmail,
    subject: `🔍 Email Security Scan: ${scanData.riskLevel} Risk - "${scanData.subject}"`,
    html,
  })
}

/**
 * Send OTP verification email
 */
export async function sendOTPEmail(
  to: string,
  otp: string,
  userName: string = 'Admin',
  orgName: string = 'PhishX'
) {
  const html = `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 0; background: #f5f5f5;">
      <!-- Header -->
      <div style="background: linear-gradient(135deg, #00ff00 0%, #00cc00 100%); padding: 40px 20px; text-align: center; color: white;">
        <h1 style="margin: 0; font-size: 32px; font-weight: bold;">PhishX</h1>
        <p style="margin: 10px 0 0 0; font-size: 14px; opacity: 0.9;">Enterprise Email Security</p>
      </div>

      <!-- Content -->
      <div style="background: white; padding: 40px 30px; border-bottom: 1px solid #eee;">
        <h2 style="color: #333; margin: 0 0 20px 0; font-size: 24px;">Verify Your Identity</h2>
        
        <p style="color: #666; font-size: 16px; margin: 0 0 10px 0;">
          Hello <strong>${userName}</strong>,
        </p>
        
        <p style="color: #666; font-size: 16px; margin: 0 0 30px 0;">
          Someone just tried to log in to your PhishX account. Please use the following One-Time Password (OTP) to verify your identity:
        </p>

        <!-- OTP Code -->
        <div style="background: #f8f9fa; border: 2px dashed #00ff00; border-radius: 8px; padding: 30px; text-align: center; margin: 30px 0;">
          <p style="color: #999; font-size: 12px; margin: 0 0 10px 0; text-transform: uppercase; letter-spacing: 2px;">One-Time Password</p>
          <p style="color: #00ff00; font-size: 48px; margin: 0; font-weight: bold; letter-spacing: 8px; font-family: 'Courier New', monospace;">
            ${otp}
          </p>
          <p style="color: #999; font-size: 12px; margin: 10px 0 0 0;">Valid for 10 minutes</p>
        </div>

        <p style="color: #666; font-size: 14px; margin: 20px 0; line-height: 1.6;">
          <strong>Security Tips:</strong>
          <br>✓ Never share this code with anyone
          <br>✓ PhishX will never ask you for this code via email
          <br>✓ If this wasn't you, change your password immediately
        </p>

        <p style="color: #666; font-size: 14px; margin: 20px 0 0 0;">
          Organization: <strong>${orgName}</strong>
        </p>
      </div>

      <!-- Footer -->
      <div style="background: #f8f9fa; padding: 20px 30px; text-align: center; border-top: 1px solid #eee;">
        <p style="color: #999; font-size: 12px; margin: 0;">
          This is an automated security email. Please do not reply.
        </p>
        <p style="color: #999; font-size: 11px; margin: 10px 0 0 0;">
          © 2024 PhishX Security Platform. All rights reserved.
        </p>
      </div>
    </div>
  `

  return sendEmail({
    to,
    subject: `🔐 Your PhishX Login Code: ${otp}`,
    html,
  })
}