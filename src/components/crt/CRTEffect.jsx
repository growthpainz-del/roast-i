import React from 'react';

export default function CRTEffect({ children, className = "" }) {
  return (
    <div className={`relative ${className}`}>
      {/* Main content */}
      <div className="relative z-10">
        {children}
      </div>
      
      {/* Scanlines overlay */}
      <div 
        className="absolute inset-0 pointer-events-none z-20"
        style={{
          background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0, 0, 0, 0.15) 2px, rgba(0, 0, 0, 0.15) 4px)',
        }}
      />
      
      {/* Screen glow */}
      <div 
        className="absolute inset-0 pointer-events-none z-0 rounded-lg"
        style={{
          boxShadow: 'inset 0 0 60px rgba(0, 255, 0, 0.1), 0 0 40px rgba(0, 255, 0, 0.15)',
        }}
      />
    </div>
  );
}