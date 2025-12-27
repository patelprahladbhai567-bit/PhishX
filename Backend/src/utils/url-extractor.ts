/**
 * URL Extraction Utility
 * Extracts all hyperlinks and URLs from email body and HTML content
 */

/**
 * Extract all URLs from plain text content using regex
 */
function extractURLsFromPlainText(text: string): string[] {
  if (!text) return []
  
  // Regex pattern to match URLs in plain text
  // Matches http://, https://, ftp://, and www. links
  const urlPattern = /(?:https?|ftp):\/\/[^\s]+|www\.[^\s]+/gi
  const matches = text.match(urlPattern) || []
  
  return Array.from(new Set(matches)) // Remove duplicates
}

/**
 * Extract URLs from HTML content by parsing href attributes
 */
function extractURLsFromHTML(html: string): string[] {
  if (!html) return []
  
  const urls: string[] = []
  
  // Match href attributes in anchor tags
  const hrefPattern = /href=["']([^"']+)["']/gi
  let match
  
  while ((match = hrefPattern.exec(html)) !== null) {
    const url = match[1]
    // Skip javascript: and mailto: links
    if (!url.startsWith('javascript:') && !url.startsWith('mailto:')) {
      urls.push(url)
    }
  }
  
  // Also check for src attributes in img tags (can be malicious)
  const srcPattern = /src=["']([^"']+)["']/gi
  while ((match = srcPattern.exec(html)) !== null) {
    const url = match[1]
    if (url.startsWith('http://') || url.startsWith('https://')) {
      urls.push(url)
    }
  }
  
  return Array.from(new Set(urls)) // Remove duplicates
}

/**
 * Detect if a URL is shortened (bit.ly, tinyurl, etc)
 */
function isShortURL(url: string): boolean {
  const shortURLDomains = [
    'bit.ly', 'tinyurl.com', 'ow.ly', 'goo.gl', 'short.link',
    'buff.ly', 'is.gd', 'tiny.cc', 'url.shortener', 'shortened.me',
    'shr.im', 'tr.im', 'u.to', 'v.gd', 'w.me', 'x.co', 'youtu.be',
    'lnkd.in', 'amzn.to'
  ]
  
  try {
    const urlObj = new URL(url)
    const hostname = urlObj.hostname.toLowerCase()
    return shortURLDomains.some(domain => hostname.includes(domain))
  } catch {
    return false
  }
}

/**
 * Extract domain from URL
 */
function extractDomain(url: string): string {
  try {
    const urlObj = new URL(url.startsWith('http') ? url : `https://${url}`)
    return urlObj.hostname
  } catch {
    return url
  }
}

/**
 * Main URL extraction function
 * Extracts URLs from both plain text and HTML body
 */
export function extractAllURLs(body: string, html?: string): {
  urls: string[]
  shortUrls: string[]
  domains: string[]
} {
  const plainTextURLs = extractURLsFromPlainText(body)
  const htmlURLs = extractURLsFromHTML(html || '')
  
  // Combine and deduplicate
  const allURLs = Array.from(new Set([...plainTextURLs, ...htmlURLs]))
  
  // Separate short URLs
  const shortUrls = allURLs.filter(url => isShortURL(url))
  const regularURLs = allURLs.filter(url => !isShortURL(url))
  
  // Extract unique domains
  const domains = Array.from(new Set(
    allURLs.map(url => extractDomain(url))
  ))
  
  console.log(`[URL Extraction] Found ${allURLs.length} total URLs`)
  console.log(`  ├─ Regular URLs: ${regularURLs.length}`)
  console.log(`  ├─ Short URLs: ${shortUrls.length}`)
  console.log(`  └─ Unique domains: ${domains.length}`)
  
  if (shortUrls.length > 0) {
    console.log(`  🔗 Short URLs detected:`)
    shortUrls.slice(0, 3).forEach(url => console.log(`    - ${url}`))
  }
  
  return {
    urls: allURLs,
    shortUrls,
    domains
  }
}

export { extractURLsFromPlainText, extractURLsFromHTML, isShortURL, extractDomain }
