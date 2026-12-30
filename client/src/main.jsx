import React from "react"
import ReactDOM from "react-dom/client"
import { BrowserRouter } from "react-router-dom"

import App from "./App"
import { AuthProvider } from "./context/AuthContext"
import { ToastProvider } from "./context/ToastContext"
import { initTheme } from "./utils/theme"
import "./index.css"
import "./premium.css"
import "./ai-workspace.css"
import "./ai-workspace-polish.css"
import "./ai-assistant-rebuild.css"
import "./careerforge-theme.css"
import "./careerforge-landing.css"
import "./careerforge-responsive.css"
import "./careerforge-breakpoints.css"
import "./careerforge-surfaces.css"
import "./premium-dark.css"

initTheme()

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
