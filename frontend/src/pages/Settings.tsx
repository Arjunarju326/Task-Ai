import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import TopBar from '../components/TopBar';
import toast from 'react-hot-toast';

const Settings: React.FC = () => {
  const { user, updateProfile } = useAuth();
  const [formData, setFormData] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    profile: {
      groq_key: user?.profile?.groq_key || '',
      gemini_key: user?.profile?.gemini_key || '',
      openai_key: user?.profile?.openai_key || '',
      claude_key: user?.profile?.claude_key || '',
    }
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    if (name.startsWith('key_')) {
      const provider = name.replace('key_', '');
      setFormData(prev => ({
        ...prev,
        profile: {
          ...prev.profile,
          [`${provider}_key`]: value
        }
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await updateProfile(formData);
      toast.success('Settings saved successfully!');
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to save settings');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-background">
      <TopBar title="Settings" />
      
      <main className="flex-1 overflow-y-auto p-8 max-w-4xl w-full mx-auto space-y-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          
          {/* User Details */}
          <section className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-foreground">User Profile Details</h2>
            <p className="text-xs text-muted-foreground">Modify your first and last name here. Your username and email are permanent.</p>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Username</label>
                <input 
                  type="text" 
                  disabled 
                  value={user?.username || ''} 
                  className="block w-full rounded-xl border border-border bg-secondary/50 py-3 px-4 text-muted-foreground cursor-not-allowed sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Email Address</label>
                <input 
                  type="text" 
                  disabled 
                  value={user?.email || ''} 
                  className="block w-full rounded-xl border border-border bg-secondary/50 py-3 px-4 text-muted-foreground cursor-not-allowed sm:text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="first_name" className="block text-sm font-medium text-foreground mb-1">First Name</label>
                <input 
                  id="first_name"
                  name="first_name"
                  type="text"
                  value={formData.first_name}
                  onChange={handleChange}
                  className="block w-full rounded-xl border border-border bg-background py-3 px-4 text-foreground focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none sm:text-sm transition-all"
                  placeholder="First name"
                />
              </div>
              <div>
                <label htmlFor="last_name" className="block text-sm font-medium text-foreground mb-1">Last Name</label>
                <input 
                  id="last_name"
                  name="last_name"
                  type="text"
                  value={formData.last_name}
                  onChange={handleChange}
                  className="block w-full rounded-xl border border-border bg-background py-3 px-4 text-foreground focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none sm:text-sm transition-all"
                  placeholder="Last name"
                />
              </div>
            </div>
          </section>

          {/* AI configurations */}
          <section className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-foreground">Custom AI Provider Keys</h2>
            <p className="text-xs text-muted-foreground">Optionally supply your custom API keys. If left blank, the system defaults to backend environmental configurations.</p>
            
            <div className="space-y-4">
              <div>
                <label htmlFor="key_groq" className="block text-sm font-medium text-foreground mb-1">Groq API Key</label>
                <input 
                  id="key_groq"
                  name="key_groq"
                  type="password"
                  value={formData.profile.groq_key}
                  onChange={handleChange}
                  className="block w-full rounded-xl border border-border bg-background py-3 px-4 text-foreground focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none sm:text-sm transition-all"
                  placeholder="gsk_..."
                />
              </div>
              <div>
                <label htmlFor="key_gemini" className="block text-sm font-medium text-foreground mb-1">Gemini API Key</label>
                <input 
                  id="key_gemini"
                  name="key_gemini"
                  type="password"
                  value={formData.profile.gemini_key}
                  onChange={handleChange}
                  className="block w-full rounded-xl border border-border bg-background py-3 px-4 text-foreground focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none sm:text-sm transition-all"
                  placeholder="AIzaSy..."
                />
              </div>
              <div>
                <label htmlFor="key_openai" className="block text-sm font-medium text-foreground mb-1">OpenAI API Key</label>
                <input 
                  id="key_openai"
                  name="key_openai"
                  type="password"
                  value={formData.profile.openai_key}
                  onChange={handleChange}
                  className="block w-full rounded-xl border border-border bg-background py-3 px-4 text-foreground focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none sm:text-sm transition-all"
                  placeholder="sk-..."
                />
              </div>
              <div>
                <label htmlFor="key_claude" className="block text-sm font-medium text-foreground mb-1">Claude (Anthropic) API Key</label>
                <input 
                  id="key_claude"
                  name="key_claude"
                  type="password"
                  value={formData.profile.claude_key}
                  onChange={handleChange}
                  className="block w-full rounded-xl border border-border bg-background py-3 px-4 text-foreground focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none sm:text-sm transition-all"
                  placeholder="sk-ant-..."
                />
              </div>
            </div>
          </section>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="flex justify-center rounded-xl bg-primary py-3 px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-all disabled:opacity-50"
            >
              {loading ? (
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent"></div>
              ) : (
                'Save Changes'
              )}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};

export default Settings;
