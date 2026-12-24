import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { BrandLogo, Button, Card, Input, Label } from './ui';
import { useApp } from '../context/AppContext';

export function LockScreen() {
  const { unlock } = useApp();
  const [passphrase, setPassphrase] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passphrase) return;
    setBusy(true);
    setError('');
    try {
      await unlock(passphrase);
      setPassphrase('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to unlock vault.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-ivory-100 bg-sacred-pattern flex items-center justify-center p-6">
      <Card className="w-full max-w-md p-8 shadow-pop">
        <div className="flex flex-col items-center text-center mb-6">
          <BrandLogo size={52} className="mb-3" />
          <h1 className="text-xl font-bold text-sandal-900">Vault Locked</h1>
          <p className="text-sm text-sandal-500 mt-1">
            Enter your master passphrase to decrypt your locally stored pilgrim profiles.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="vault-pass" required>
              Master Passphrase
            </Label>
            <Input
              id="vault-pass"
              type="password"
              placeholder="Enter passphrase"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              autoFocus
            />
            {error && <p className="text-xs text-rose-600 mt-1.5 font-medium">{error}</p>}
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={busy || !passphrase}>
            <Lock className="w-4 h-4" />
            {busy ? 'Decrypting…' : 'Unlock Assistant'}
          </Button>
        </form>

        <div className="mt-6 pt-4 border-t border-ivory-200 flex items-center justify-center gap-2 text-xs text-sandal-500">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          AES-GCM 256-bit · PBKDF2-SHA256 · Local Only
        </div>
      </Card>
    </div>
  );
}
