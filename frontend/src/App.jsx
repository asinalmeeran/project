import React, { useState, useEffect } from 'react';
import useWebRTC from './hooks/useWebRTC';
import VideoGrid from './components/VideoGrid';
import Whiteboard from './components/Whiteboard';
import FileShare from './components/FileShare';
import AIAssistant from './components/AIAssistant';
import { 
  Mic, MicOff, Video, VideoOff, PhoneOff, 
  MessageSquare, Users, Info, Sparkles, 
  MonitorUp, PenTool, Share2, Copy, Plus, Lock, User
} from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:5000`;

function App() {
  const [inRoom, setInRoom] = useState(false);
  const [roomId, setRoomId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegister, setIsRegister] = useState(false);
  const [token, setToken] = useState(localStorage.getItem('aura_token'));
  const [user, setUser] = useState(localStorage.getItem('aura_user'));
  const [sidePanel, setSidePanel] = useState(null);
  const [copyToast, setCopyToast] = useState(false);

  const {
    localStream,
    remoteStreams,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    isAudioMuted,
    isVideoMuted,
    isScreenSharing,
    leaveRoom,
    sendFile,
    incomingFiles,
    transcripts,
    sendTranscript
  } = useWebRTC(inRoom ? roomId : null, user);

  useEffect(() => {
    if (copyToast) {
      const timer = setTimeout(() => setCopyToast(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [copyToast]);

  const handleAuth = async (e) => {
    e.preventDefault();
    const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login';
    try {
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: email, password })
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('aura_token', data.token);
        localStorage.setItem('aura_user', data.username);
        setToken(data.token);
        setUser(data.username);
      } else {
        alert(data.message);
      }
    } catch (err) {
      alert('Authentication failed');
    }
  };

  const handleJoin = (e) => {
    e.preventDefault();
    if (roomId.trim() && token) {
      setInRoom(true);
    }
  };

  const createNewMeeting = () => {
    const randomId = Math.random().toString(36).substring(2, 10);
    setRoomId(randomId);
  };

  const handleLeave = () => {
    leaveRoom();
    setInRoom(false);
  };

  const logout = () => {
    localStorage.clear();
    window.location.reload();
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopyToast(true);
  };

  if (!inRoom) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', background: 'radial-gradient(circle at top, #1E1B4B 0%, #0A0A0B 60%)' }}>
        <div style={{ background: 'rgba(255,255,255,0.05)', backdropFilter: 'blur(16px)', border: '1px solid rgba(255,255,255,0.1)', padding: 40, borderRadius: 16, textAlign: 'center', width: 400 }}>
          <h1 style={{ color: 'white', marginBottom: 8, fontSize: '2.5rem' }}>Aura Meet</h1>
          <p style={{ color: '#8ab4f8', marginBottom: 32 }}>Secure, end-to-end encrypted meetings</p>
          
          {!token ? (
            <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <h3 style={{ color: 'white', marginBottom: 8 }}>{isRegister ? 'Create Account' : 'Sign In'}</h3>
              <div style={{ position: 'relative' }}>
                <User size={18} style={{ position: 'absolute', left: 12, top: 12, color: '#8ab4f8' }} />
                <input 
                  type="email" 
                  placeholder="Email Address" 
                  value={email} 
                  onChange={e => setEmail(e.target.value)} 
                  required 
                  style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.1)', padding: '12px 12px 12px 40px', borderRadius: 8, color: 'white', width: '100%', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ position: 'relative' }}>
                <Lock size={18} style={{ position: 'absolute', left: 12, top: 12, color: '#8ab4f8' }} />
                <input 
                  type="password" 
                  placeholder="Password" 
                  value={password} 
                  onChange={e => setPassword(e.target.value)} 
                  required 
                  style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.1)', padding: '12px 12px 12px 40px', borderRadius: 8, color: 'white', width: '100%', boxSizing: 'border-box' }}
                />
              </div>
              <button type="submit" style={{ background: '#8ab4f8', color: '#0A0A0B', padding: 14, borderRadius: 8, fontWeight: 'bold', border: 'none', cursor: 'pointer' }}>
                {isRegister ? 'Register' : 'Login'}
              </button>
              <p style={{ color: '#e8eaed', fontSize: 13, cursor: 'pointer' }} onClick={() => setIsRegister(!isRegister)}>
                {isRegister ? 'Already have an account? Login' : "Don't have an account? Register"}
              </p>
            </form>
          ) : (
            <form onSubmit={handleJoin} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ textAlign: 'left' }}>
                <p style={{ color: '#8ab4f8', fontSize: 14, marginBottom: 8 }}>Signed in as: <strong>{user}</strong></p>
                <label style={{ color: 'white', fontSize: 13, marginBottom: 4, display: 'block' }}>Meeting Code</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input 
                    type="text" 
                    placeholder="abc-defg-hij" 
                    value={roomId} 
                    onChange={e => setRoomId(e.target.value)} 
                    required 
                    style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.1)', padding: 12, borderRadius: 8, color: 'white', flex: 1 }}
                  />
                  <button type="button" onClick={createNewMeeting} style={{ background: 'rgba(255,255,255,0.1)', color: 'white', border: '1px solid rgba(255,255,255,0.1)', padding: '0 12px', borderRadius: 8 }} title="New Meeting">
                    <Plus size={20} />
                  </button>
                </div>
              </div>
              <button type="submit" style={{ background: '#8ab4f8', color: '#0A0A0B', padding: 14, borderRadius: 8, fontWeight: 'bold', border: 'none', cursor: 'pointer' }}>
                Join Meeting
              </button>
              <button type="button" onClick={logout} style={{ background: 'transparent', color: '#ea4335', border: 'none', fontSize: 13, cursor: 'pointer' }}>
                Logout
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const shareableUrl = `${window.location.origin}?room=${roomId}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'transparent' }}>
      {copyToast && (
        <div style={{ position: 'fixed', top: 24, left: '50%', transform: 'translateX(-50%)', background: '#8ab4f8', color: '#0A0A0B', padding: '12px 24px', borderRadius: 32, fontWeight: 'bold', zIndex: 1000, boxShadow: '0 4px 20px rgba(0,0,0,0.5)' }}>
          Meeting link copied!
        </div>
      )}

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <main style={{ flex: 1, position: 'relative', display: 'flex' }}>
          <VideoGrid localStream={localStream} remoteStreams={remoteStreams} username={user} />
        </main>
        
        {sidePanel && (
          <aside className="side-panel">
            <header className="panel-header">
              <h3 style={{ margin: 0, textTransform: 'capitalize' }}>{sidePanel === 'info' ? 'Meeting Details' : sidePanel}</h3>
              <button className="control-button" onClick={() => setSidePanel(null)} style={{ border: 'none', background: 'transparent', color: 'white', width: 32, height: 32, cursor: 'pointer' }}>✕</button>
            </header>
            <div style={{ flex: 1, overflowY: 'auto' }}>
              {sidePanel === 'whiteboard' && <Whiteboard roomId={roomId} />}
              {sidePanel === 'files' && <FileShare sendFile={sendFile} incomingFiles={incomingFiles} />}
              {sidePanel === 'ai' && <AIAssistant sendTranscript={sendTranscript} transcripts={transcripts} roomId={roomId} />}
              {sidePanel === 'info' && (
                <div style={{ padding: 24 }}>
                  <h4 style={{ marginBottom: 16 }}>Joining Info</h4>
                  <div style={{ background: 'rgba(0,0,0,0.2)', padding: 16, borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)' }}>
                    <p style={{ margin: '0 0 8px 0', fontSize: 13, color: '#8ab4f8' }}>Meeting Link</p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <code style={{ fontSize: 12, wordBreak: 'break-all' }}>{shareableUrl}</code>
                      <button onClick={() => copyToClipboard(shareableUrl)} style={{ background: 'transparent', border: 'none', color: '#8ab4f8', cursor: 'pointer' }}>
                        <Copy size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      <footer className="control-bar">
        <div style={{ position: 'absolute', left: 24, fontSize: 14, color: 'white', opacity: 0.8 }}>
          {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} | {roomId}
        </div>
        
        <div style={{ display: 'flex', gap: 12 }}>
          <button className={`control-button ${isAudioMuted ? 'off' : ''}`} onClick={toggleAudio}>
            {isAudioMuted ? <MicOff size={20} /> : <Mic size={20} />}
          </button>
          <button className={`control-button ${isVideoMuted ? 'off' : ''}`} onClick={toggleVideo}>
            {isVideoMuted ? <VideoOff size={20} /> : <Video size={20} />}
          </button>
          <button className={`control-button ${isScreenSharing ? 'active' : ''}`} onClick={toggleScreenShare}>
            <MonitorUp size={20} />
          </button>
          <button className="control-button danger" onClick={handleLeave}>
            <PhoneOff size={20} />
          </button>
        </div>

        <div style={{ position: 'absolute', right: 24, display: 'flex', gap: 8 }}>
          <button className={`control-button ${sidePanel === 'info' ? 'active' : ''}`} onClick={() => setSidePanel(sidePanel === 'info' ? null : 'info')}>
            <Info size={20} />
          </button>
          <button className={`control-button ${sidePanel === 'ai' ? 'active' : ''}`} onClick={() => setSidePanel(sidePanel === 'ai' ? null : 'ai')}>
            <Sparkles size={20} />
          </button>
          <button className={`control-button ${sidePanel === 'whiteboard' ? 'active' : ''}`} onClick={() => setSidePanel(sidePanel === 'whiteboard' ? null : 'whiteboard')}>
            <PenTool size={20} />
          </button>
          <button className={`control-button ${sidePanel === 'files' ? 'active' : ''}`} onClick={() => setSidePanel(sidePanel === 'files' ? null : 'files')}>
            <Share2 size={20} />
          </button>
        </div>
      </footer>
    </div>
  );
}

export default App;



