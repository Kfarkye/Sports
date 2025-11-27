
import React, { useState, useEffect } from 'react';
import { X, Database, CheckCircle2, AlertCircle, Save, Globe } from 'lucide-react';
import { isSupabaseConfigured, setSupabaseKey, getSupabaseUrl } from '../lib/supabase';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  const [key, setKey] = useState('');
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    setIsConnected(isSupabaseConfigured());
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (key.length > 20) {
        setSupabaseKey(key);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose}></div>
      
      <div className="relative bg-[#111] border border-white/10 w-full max-w-md rounded-3xl p-8 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        <button 
            onClick={onClose} 
            className="absolute top-6 right-6 text-secondary hover:text-white transition-colors"
        >
            <X size={20} />
        </button>

        <div className="mb-6 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${isConnected ? 'bg-green-500/10 border-green-500/20 text-green-500' : 'bg-brand/10 border-brand/20 text-brand'}`}>
                <Database size={20} />
            </div>
            <div>
                <h2 className="text-xl font-bold text-white">Cloud Configuration</h2>
                <p className="text-xs text-secondary">Connect your backend to enable "Sharp" features.</p>
            </div>
        </div>

        <div className="space-y-6">
            <div className="p-4 bg-white/5 border border-white/5 rounded-xl space-y-3">
                <div className="flex items-start gap-3">
                    <Globe size={16} className="text-secondary mt-0.5" />
                    <div>
                        <div className="text-[10px] font-bold text-secondary uppercase tracking-wider mb-1">Target Endpoint</div>
                        <div className="text-sm font-mono text-white break-all">{getSupabaseUrl()}</div>
                    </div>
                </div>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
                <div className="space-y-2">
                    <label className="text-xs font-bold text-secondary uppercase tracking-wider ml-1">Supabase Anon Key</label>
                    <input 
                        type="password" 
                        value={key}
                        onChange={(e) => setKey(e.target.value)}
                        className="w-full bg-black border border-white/10 rounded-xl py-3 px-4 text-white placeholder-secondary/30 focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-all font-mono text-xs"
                        placeholder={isConnected ? "••••••••••••••••••••••••" : "eyJh..."}
                    />
                    <p className="text-[10px] text-secondary/60 ml-1">
                        Found in Supabase Dashboard → Project Settings → API
                    </p>
                </div>

                <button 
                    type="submit" 
                    disabled={key.length < 20}
                    className="w-full bg-white text-black font-bold py-3.5 rounded-xl hover:bg-gray-200 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <Save size={16} />
                    {isConnected ? 'Update Connection' : 'Connect Cloud'}
                </button>
            </form>

            <div className={`flex items-center gap-2 p-3 rounded-lg border text-xs ${isConnected ? 'bg-green-900/10 border-green-900/30 text-green-400' : 'bg-yellow-900/10 border-yellow-900/30 text-yellow-400'}`}>
                {isConnected ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                <span>
                    {isConnected 
                        ? "System Online: Bet tracking & Sync active." 
                        : "System Offline: Local storage only."}
                </span>
            </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
