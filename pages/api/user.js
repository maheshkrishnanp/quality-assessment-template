export default function handler(req, res) {
  // Try to return the OS username available to Node.js on Windows via environment
  const username = process.env.USERNAME || process.env.USER || ''
  res.status(200).json({ username })
}
