import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Sparkles, Loader2, ClipboardList } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:5000`;

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export default function AIAssistant({ sendTranscript, transcripts, roomId }) {
  const [isListening, setIsListening] = useState(false);
  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const recognitionRef = useRef(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcripts]);

  const toggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const startListening = () => {
    if (!SpeechRecognition) {
      alert('Speech Recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          const text = event.results[i][0].transcript.trim();
          if (text) {
            sendTranscript(text);
          }
        }
      }
    };

    recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      if (event.error !== 'no-speech') {
        setIsListening(false);
      }
    };

    recognition.onend = () => {
      // Auto-restart if still in listening mode
      if (isListening && recognitionRef.current) {
        try { recognitionRef.current.start(); } catch (e) { /* ignore */ }
      }
    };

    recognition.start();
    recognitionRef.current = recognition;
    setIsListening(true);
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.abort();
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  const generateSummary = async () => {
    setLoadingSummary(true);
    try {
      const res = await fetch(`${API_URL}/api/meetings/${roomId}/summary`);
      const data = await res.json();
      setSummary(data);
    } catch (err) {
      console.error('Error fetching summary:', err);
      setSummary({ summary: 'Failed to generate summary.', actionItems: [] });
    }
    setLoadingSummary(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: 16, gap: 16 }}>
      {/* Header */}
      <div className="glass-panel" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 40, height: 40, borderRadius: 10,
            background: 'linear-gradient(135deg, #6366F1, #EC4899)',
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <Sparkles size={20} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>AI Meeting Assistant</h3>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Real-time speech-to-text & summarization
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            onClick={toggleListening}
            className={isListening ? 'danger' : ''}
            style={{ padding: '8px 16px', position: 'relative' }}
          >
            {isListening ? (
              <>
                <MicOff size={16} /> Stop Listening
                <span style={{
                  position: 'absolute', top: -4, right: -4,
                  width: 12, height: 12, borderRadius: '50%',
                  background: '#EF4444',
                  animation: 'pulse 1.5s infinite',
                  boxShadow: '0 0 8px rgba(239,68,68,0.6)'
                }} />
              </>
            ) : (
              <><Mic size={16} /> Start Listening</>
            )}
          </button>
          <button
            className="secondary"
            onClick={generateSummary}
            disabled={loadingSummary}
            style={{ padding: '8px 16px' }}
          >
            {loadingSummary ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <ClipboardList size={16} />}
            {loadingSummary ? 'Generating...' : 'Get Summary'}
          </button>
        </div>
      </div>

      {/* Live Transcript Feed */}
      <div
        ref={scrollRef}
        className="custom-scrollbar"
        style={{
          flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10,
          padding: '12px',
          background: 'rgba(0,0,0,0.2)', borderRadius: 12, border: '1px solid var(--panel-border)'
        }}
      >
        {transcripts.length === 0 && (
          <div style={{ textAlign: 'center', color: 'var(--text-secondary)', marginTop: 60, fontSize: '0.95rem' }}>
            <Mic size={32} style={{ marginBottom: 12, opacity: 0.4 }} />
            <p>No transcripts yet.</p>
            <p style={{ fontSize: '0.85rem' }}>Click "Start Listening" to begin real-time transcription.</p>
          </div>
        )}
        {transcripts.map((t, i) => (
          <div key={i} className="animate-fade-in" style={{
            display: 'flex', gap: 10, alignItems: 'flex-start'
          }}>
            <div style={{
              width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
              background: 'linear-gradient(135deg, #6366F1, #8B5CF6)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.75rem', fontWeight: 700
            }}>
              {(t.user || '?')[0].toUpperCase()}
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 2 }}>
                <strong style={{ color: 'var(--text-primary)' }}>{t.user}</strong>
                {t.timestamp && <span> • {new Date(t.timestamp).toLocaleTimeString()}</span>}
              </div>
              <div style={{ fontSize: '0.95rem', lineHeight: 1.5 }}>{t.text}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Summary Panel */}
      {summary && (
        <div className="glass-panel animate-fade-in" style={{ padding: 20, borderLeft: '3px solid #10B981' }}>
          <h4 style={{ margin: '0 0 8px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={16} style={{ color: '#10B981' }} /> Meeting Summary
          </h4>
          <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, whiteSpace: 'pre-wrap', margin: '0 0 12px' }}>
            {summary.summary}
          </p>
          {summary.actionItems && summary.actionItems.length > 0 && (
            <>
              <h5 style={{ margin: '0 0 6px', color: '#F59E0B' }}>Action Items:</h5>
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                {summary.actionItems.map((item, i) => (
                  <li key={i} style={{ color: 'var(--text-secondary)', marginBottom: 4 }}>{item}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(1.3); }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
