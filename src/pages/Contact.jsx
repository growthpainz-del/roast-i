import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';

const inputCls = 'w-full px-4 py-3 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-sm text-white focus:border-[#00ff00] outline-none';

// Public Contact page — trust page, no login required.
// Messages go through the submitContactMessage function so anonymous
// visitors (the app's whole public audience) can reach the team.
export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (sending) return;
    setError('');
    setSending(true);
    try {
      await base44.functions.invoke('submitContactMessage', form);
      setSent(true);
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not send your message — try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-black flex flex-col items-center px-4 py-12">
      <div className="w-full max-w-2xl">
        <Link to="/" className="font-mono text-xs text-[#00ff00]/60 hover:text-[#00ff00]">← back to ROAST-i</Link>
        <h1 className="font-mono font-bold text-3xl sm:text-4xl text-[#00ff00] tracking-[0.15em] mt-6">Contact</h1>
        <p className="font-mono text-xs text-[#00ff00]/50 mt-2">
          Questions about a roast, a submission, or the studio — drop it here. The team reads every message.
        </p>

        {sent ? (
          <div className="mt-8 px-4 py-3 bg-[#00ff00]/10 border border-[#00ff00]/40 rounded font-mono text-sm text-[#00ff00]">
            Message received — the team will get back to you at {form.email}.
            <div className="mt-3">
              <Link to="/" className="underline hover:text-white">back to ROAST-i</Link>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-4">
            <div>
              <label className="block font-mono text-xs text-[#00ff00]/50 mb-1 uppercase">Name (optional)</label>
              <input value={form.name} onChange={set('name')} maxLength={100} className={inputCls} placeholder="How should we call you" />
            </div>
            <div>
              <label className="block font-mono text-xs text-[#00ff00]/50 mb-1 uppercase">Email *</label>
              <input type="email" required value={form.email} onChange={set('email')} maxLength={254} className={inputCls} placeholder="you@example.com" />
            </div>
            <div>
              <label className="block font-mono text-xs text-[#00ff00]/50 mb-1 uppercase">Message *</label>
              <textarea required value={form.message} onChange={set('message')} maxLength={2000} rows={6}
                className={`${inputCls} resize-y`} placeholder="What's on your mind" />
            </div>
            {error && <p className="font-mono text-xs text-red-400">{error}</p>}
            <button type="submit" disabled={sending}
              className="px-6 py-3 rounded font-mono text-sm bg-[#00ff00] text-black hover:bg-[#00ff00]/90 disabled:opacity-60">
              {sending ? 'SENDING…' : 'SEND MESSAGE'}
            </button>
          </form>
        )}

        <div className="mt-10 pt-6 border-t border-[#00ff00]/10 font-mono text-xs text-white/50 leading-relaxed">
          You can also find the team at the live roast shows — tracks submitted from the
          <Link to="/LiveSubmit" className="text-[#00ff00] hover:underline"> submission page</Link>
          {' '}get reviewed on stream.
        </div>
      </div>
    </div>
  );
}