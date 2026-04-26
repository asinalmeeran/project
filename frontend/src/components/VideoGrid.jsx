import React, { useEffect, useRef } from 'react';

const VideoElement = ({ stream, isLocal, name }) => {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="video-container">
      <video ref={videoRef} autoPlay playsInline muted={isLocal} />
      <div className="name-badge">{name || (isLocal ? 'You' : 'Participant')}</div>
    </div>
  );
};

export default function VideoGrid({ localStream, remoteStreams, username }) {
  const allStreams = [
    { id: 'local', stream: localStream, name: `${username} (You)`, isLocal: true },
    ...Object.entries(remoteStreams).map(([id, stream]) => ({ 
      id, 
      stream, 
      name: 'Participant', 
      isLocal: false 
    }))
  ].filter(s => s.stream);

  return (
    <div className="video-grid" style={{ 
      gridTemplateColumns: allStreams.length > 1 ? `repeat(auto-fit, minmax(300px, 1fr))` : '1fr',
      gridTemplateRows: allStreams.length > 2 ? `repeat(auto-fit, minmax(200px, 1fr))` : '1fr',
      maxWidth: '1200px',
      margin: '0 auto',
      width: '100%'
    }}>
      {allStreams.map(s => (
        <VideoElement key={s.id} stream={s.stream} isLocal={s.isLocal} name={s.name} />
      ))}
    </div>
  );
}

