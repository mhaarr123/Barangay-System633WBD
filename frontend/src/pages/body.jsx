import React from "react";
import Header from "./Header";   // ✅ Shared Header
import "./body.css";

function Body({ children }) {
  return (
    <div className="app-body">
      {/* Global Header */}
      <Header />

      {/* Main content injected per page */}
      <main id="main-content" className="app-content" tabIndex="-1">
        {children}
      </main>

      {/* Footer placeholder (optional) */}
      {/* <footer className="app-footer">Footer content here</footer> */}
    </div>
  );
}

export default Body;
