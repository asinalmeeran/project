import React, { useState, useRef, useCallback } from 'react';
import { Upload, FileText, Image, Film, Music, File, Download } from 'lucide-react';

export default function FileShare({ sendFile, incomingFiles }) {
  const [isDragging, setIsDragging] = useState(false);
  const [sentFiles, setSentFiles] = useState([]);
  const fileInputRef = useRef(null);

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDragIn = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragOut = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const files = [...e.dataTransfer.files];
    files.forEach(processFile);
  }, [sendFile]);

  const handleFileSelect = (e) => {
    const files = [...e.target.files];
    files.forEach(processFile);
  };

  const processFile = (file) => {
    const url = URL.createObjectURL(file);
    setSentFiles(prev => [...prev, { name: file.name, url, type: file.type, size: file.size }]);
    sendFile(file);
  };

  const getFileIcon = (type) => {
    if (!type) return <File size={24} />;
    if (type.startsWith('image/')) return <Image size={24} />;
    if (type.startsWith('video/')) return <Film size={24} />;
    if (type.startsWith('audio/')) return <Music size={24} />;
    if (type.includes('pdf') || type.includes('document') || type.includes('text')) return <FileText size={24} />;
    return <File size={24} />;
  };

  const formatSize = (bytes) => {
    if (!bytes) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  };

  const getPreview = (file) => {
    if (file.type && file.type.startsWith('image/')) {
      return (
        <img
          src={file.url}
          alt={file.name}
          style={{ width: '100%', maxHeight: 180, objectFit: 'cover', borderRadius: 8, marginTop: 8 }}
        />
      );
    }
    if (file.type && file.type.startsWith('video/')) {
      return (
        <video
          src={file.url}
          controls
          style={{ width: '100%', maxHeight: 180, borderRadius: 8, marginTop: 8 }}
        />
      );
    }
    return null;
  };

  const FileCard = ({ file, direction }) => (
    <div className="glass-panel animate-fade-in" style={{
      padding: '16px',
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      borderLeft: direction === 'sent' ? '3px solid var(--accent-color)' : '3px solid #10B981',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{
          width: 44, height: 44, borderRadius: 10,
          background: direction === 'sent' ? 'rgba(99,102,241,0.15)' : 'rgba(16,185,129,0.15)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: direction === 'sent' ? 'var(--accent-color)' : '#10B981',
          flexShrink: 0
        }}>
          {getFileIcon(file.type)}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: '0.95rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {file.name}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            {direction === 'sent' ? 'Sent' : 'Received'} {file.size ? `• ${formatSize(file.size)}` : ''}
          </div>
        </div>
        <a href={file.url} download={file.name} style={{ textDecoration: 'none' }}>
          <button className="secondary" style={{ padding: '6px 10px' }}>
            <Download size={16} />
          </button>
        </a>
      </div>
      {getPreview(file)}
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: 16, gap: 16 }}>
      {/* Drop Zone */}
      <div
        onDragEnter={handleDragIn}
        onDragLeave={handleDragOut}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        style={{
          border: `2px dashed ${isDragging ? 'var(--accent-color)' : 'rgba(255,255,255,0.12)'}`,
          borderRadius: 16,
          padding: '40px 24px',
          textAlign: 'center',
          cursor: 'pointer',
          transition: 'all 0.25s ease',
          background: isDragging ? 'rgba(99,102,241,0.08)' : 'transparent',
          transform: isDragging ? 'scale(1.01)' : 'scale(1)',
        }}
      >
        <Upload size={36} style={{ color: 'var(--accent-color)', marginBottom: 12 }} />
        <p style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600 }}>
          {isDragging ? 'Drop files here...' : 'Drag & drop files here'}
        </p>
        <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
          or click to browse • Files are sent peer-to-peer
        </p>
        <input
          type="file"
          ref={fileInputRef}
          style={{ display: 'none' }}
          multiple
          onChange={handleFileSelect}
        />
      </div>

      {/* Files List */}
      <div className="custom-scrollbar" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {sentFiles.length === 0 && incomingFiles.length === 0 && (
          <div style={{ textAlign: 'center', color: 'var(--text-secondary)', marginTop: 40, fontSize: '0.95rem' }}>
            No files shared yet. Drag and drop or click above to share files with peers.
          </div>
        )}
        {sentFiles.map((f, i) => <FileCard key={'s-' + i} file={f} direction="sent" />)}
        {incomingFiles.map((f, i) => <FileCard key={'r-' + i} file={f} direction="received" />)}
      </div>
    </div>
  );
}
