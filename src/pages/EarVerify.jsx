import React from 'react';
import EarVerifyWizard from '@/components/earverify/EarVerifyWizard';

// Public page — the fan ear-verify wizard completes a live submission with no
// login (handle-keyed, same as /LiveSubmit).
export default function EarVerify() {
  const urlParams = new URLSearchParams(window.location.search);
  return (
    <div className="bg-[#0B0F12] min-h-screen">
      <EarVerifyWizard initialHandle={urlParams.get('handle')} />
    </div>
  );
}