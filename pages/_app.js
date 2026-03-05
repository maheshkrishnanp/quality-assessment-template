import '../styles/globals.css'
import React from 'react'

// Custom App component for Next.js. Imports global CSS.
export default function App({ Component, pageProps }) {
  return <Component {...pageProps} />
}
