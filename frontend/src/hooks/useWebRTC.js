import { useState, useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
  ],
};

const WS_URL = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:5000`;

export default function useWebRTC(roomId, username) {
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({});
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  
  const [incomingFiles, setIncomingFiles] = useState([]);
  const [transcripts, setTranscripts] = useState([]);

  const socketRef = useRef(null);
  const peersRef = useRef({});
  const dataChannelsRef = useRef({});
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);

  useEffect(() => {
    if (!roomId) return;

    // 1. Initialize Socket
    socketRef.current = io(WS_URL);

    // 2. Get local media
    navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      .then((stream) => {
        setLocalStream(stream);
        localStreamRef.current = stream;

        // 3. Join Room
        socketRef.current.emit('join-room', roomId, socketRef.current.id, username);

        socketRef.current.on('user-connected', ({ userId, socketId, username: peerName }) => {
          console.log('User connected:', peerName);
          const peer = createPeer(socketId, socketRef.current.id, stream);
          peersRef.current[socketId] = peer;
        });

        socketRef.current.on('offer', async (payload) => {
          const peer = addPeer(payload.offer, payload.caller, stream);
          peersRef.current[payload.caller] = peer;
        });

        socketRef.current.on('answer', (payload) => {
          const peer = peersRef.current[payload.caller];
          if (peer) {
            peer.setRemoteDescription(new RTCSessionDescription(payload.answer));
          }
        });

        socketRef.current.on('ice-candidate', (payload) => {
          const peer = peersRef.current[payload.caller];
          if (peer) {
            peer.addIceCandidate(new RTCIceCandidate(payload.candidate));
          }
        });

        socketRef.current.on('user-disconnected', ({ socketId }) => {
          if (peersRef.current[socketId]) {
            peersRef.current[socketId].close();
            delete peersRef.current[socketId];
          }
          setRemoteStreams((prev) => {
            const next = { ...prev };
            delete next[socketId];
            return next;
          });
        });

        socketRef.current.on('new-transcript-chunk', (data) => {
          setTranscripts(prev => [...prev, data]);
        });
      })
      .catch((err) => console.error('Media error', err));

    return () => {
      leaveRoom();
    };
  }, [roomId]);

  function createPeer(userToSignal, callerID, stream) {
    const peer = new RTCPeerConnection(ICE_SERVERS);

    // Data Channel for file sharing
    const dataChannel = peer.createDataChannel('file-transfer');
    setupDataChannel(dataChannel, userToSignal);
    dataChannelsRef.current[userToSignal] = dataChannel;

    peer.onicecandidate = (e) => {
      if (e.candidate) {
        socketRef.current.emit('ice-candidate', {
          target: userToSignal,
          caller: callerID,
          candidate: e.candidate,
        });
      }
    };

    peer.ontrack = (e) => {
      setRemoteStreams((prev) => ({
        ...prev,
        [userToSignal]: e.streams[0]
      }));
    };

    stream.getTracks().forEach((track) => peer.addTrack(track, stream));

    peer.createOffer().then((offer) => {
      peer.setLocalDescription(offer);
      socketRef.current.emit('offer', {
        target: userToSignal,
        caller: callerID,
        offer: offer,
      });
    });

    return peer;
  }

  function addPeer(incomingSignal, callerID, stream) {
    const peer = new RTCPeerConnection(ICE_SERVERS);

    peer.ondatachannel = (event) => {
      setupDataChannel(event.channel, callerID);
      dataChannelsRef.current[callerID] = event.channel;
    };

    peer.onicecandidate = (e) => {
      if (e.candidate) {
        socketRef.current.emit('ice-candidate', {
          target: callerID,
          caller: socketRef.current.id,
          candidate: e.candidate,
        });
      }
    };

    peer.ontrack = (e) => {
      setRemoteStreams((prev) => ({
        ...prev,
        [callerID]: e.streams[0]
      }));
    };

    stream.getTracks().forEach((track) => peer.addTrack(track, stream));

    peer.setRemoteDescription(new RTCSessionDescription(incomingSignal));
    peer.createAnswer().then((answer) => {
      peer.setLocalDescription(answer);
      socketRef.current.emit('answer', {
        target: callerID,
        caller: socketRef.current.id,
        answer: answer,
      });
    });

    return peer;
  }

  function setupDataChannel(channel, peerId) {
    channel.binaryType = 'arraybuffer';
    
    // Simplistic file reassembly buffer (for demo purposes)
    let fileBuffer = [];
    let fileMeta = null;

    channel.onmessage = (e) => {
      if (typeof e.data === 'string') {
        const msg = JSON.parse(e.data);
        if (msg.type === 'file-meta') {
          fileMeta = msg;
          fileBuffer = [];
        } else if (msg.type === 'file-done') {
          const blob = new Blob(fileBuffer, { type: fileMeta.fileType });
          const url = URL.createObjectURL(blob);
          setIncomingFiles(prev => [...prev, { name: fileMeta.name, url, type: fileMeta.fileType, peerId }]);
        }
      } else {
        fileBuffer.push(e.data);
      }
    };
  }

  const sendFile = async (file) => {
    Object.values(dataChannelsRef.current).forEach(channel => {
      if (channel.readyState === 'open') {
        channel.send(JSON.stringify({ type: 'file-meta', name: file.name, fileType: file.type }));
        
        const reader = new FileReader();
        reader.onload = (e) => {
          const arrayBuffer = e.target.result;
          const chunkSize = 16384; // 16kb
          for (let i = 0; i < arrayBuffer.byteLength; i += chunkSize) {
            channel.send(arrayBuffer.slice(i, i + chunkSize));
          }
          channel.send(JSON.stringify({ type: 'file-done' }));
        };
        reader.readAsArrayBuffer(file);
      }
    });
  };

  const leaveRoom = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
    }
    setLocalStream(null);
    setRemoteStreams({});
    if (socketRef.current) {
      socketRef.current.disconnect();
    }
    peersRef.current = {};
    dataChannelsRef.current = {};
  };

  const toggleAudio = () => {
    if (localStream) {
      const track = localStream.getAudioTracks()[0];
      track.enabled = !track.enabled;
      setIsAudioMuted(!track.enabled);
    }
  };

  const toggleVideo = () => {
    if (localStream) {
      const track = localStream.getVideoTracks()[0];
      track.enabled = !track.enabled;
      setIsVideoMuted(!track.enabled);
    }
  };

  const toggleScreenShare = async () => {
    if (!isScreenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        screenStreamRef.current = screenStream;
        
        const videoTrack = screenStream.getVideoTracks()[0];
        
        videoTrack.onended = () => {
          stopScreenShare();
        };

        // Replace track in peer connections
        Object.values(peersRef.current).forEach(peer => {
          const sender = peer.getSenders().find(s => s.track.kind === 'video');
          if (sender) sender.replaceTrack(videoTrack);
        });

        // Update local preview
        setLocalStream(new MediaStream([videoTrack, localStream.getAudioTracks()[0]]));
        setIsScreenSharing(true);
      } catch (err) {
        console.error('Screen sharing failed', err);
      }
    } else {
      stopScreenShare();
    }
  };

  const stopScreenShare = () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach(t => t.stop());
    }
    const videoTrack = localStreamRef.current.getVideoTracks()[0];
    
    Object.values(peersRef.current).forEach(peer => {
      const sender = peer.getSenders().find(s => s.track.kind === 'video');
      if (sender) sender.replaceTrack(videoTrack);
    });

    setLocalStream(new MediaStream([videoTrack, localStreamRef.current.getAudioTracks()[0]]));
    setIsScreenSharing(false);
  };

  const sendTranscript = useCallback((text) => {
    if (socketRef.current) {
      socketRef.current.emit('transcript-chunk', { text });
    }
  }, []);

  return {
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
  };
}
