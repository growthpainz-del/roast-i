import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'
import { installNetworkRetryGuard } from '@/lib/networkRetryGuard'

installNetworkRetryGuard();

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)