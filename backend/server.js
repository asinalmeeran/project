require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey_dev_only';

// Mock DB for Users and Meetings
const users = []; // { id, username, password }
const meetingTranscripts = {}; // { roomId: [{ user: '...', text: '...' }] }

// Auth Routes
app.post('/api/auth/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ message: 'Username and password required' });
  
  if (users.find(u => u.username === username)) {
    return res.status(400).json({ message: 'Username already exists' });
  }
  
  const user = { id: Date.now().toString(), username, password };
  users.push(user);
  
  const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '24h' });
  res.json({ token, username });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  const user = users.find(u => u.username === username && u.password === password);
  
  if (!user) return res.status(401).json({ message: 'Invalid credentials' });
  
  const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '24h' });
  res.json({ token, username });
});

// Socket.io WebRTC Signaling & Transcription Routing
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('join-room', (roomId, userId, username) => {
    socket.join(roomId);
    console.log(`User ${username} (${userId}) joined room ${roomId}`);
    
    // Notify others in room
    socket.to(roomId).emit('user-connected', { userId, socketId: socket.id, username });

    // Initialize transcript array if new room
    if (!meetingTranscripts[roomId]) {
      meetingTranscripts[roomId] = [];
    }

    // Signaling
    socket.on('offer', (payload) => {
      io.to(payload.target).emit('offer', payload);
    });

    socket.on('answer', (payload) => {
      io.to(payload.target).emit('answer', payload);
    });

    socket.on('ice-candidate', (payload) => {
      io.to(payload.target).emit('ice-candidate', payload);
    });

    // Drawing Whiteboard (fallback over socket layer if datachannel not preferred)
    socket.on('draw', (drawData) => {
      socket.to(roomId).emit('draw', drawData);
    });

    // Text transcription packet
    socket.on('transcript-chunk', (data) => {
      meetingTranscripts[roomId].push({ user: username, text: data.text, timestamp: new Date() });
      io.to(roomId).emit('new-transcript-chunk', { user: username, text: data.text, timestamp: new Date() });
    });

    socket.on('disconnect', () => {
      socket.to(roomId).emit('user-disconnected', { socketId: socket.id, userId });
      console.log('User disconnected:', socket.id);
    });
  });
});

// AI Meeting Assistant - Endpoint to get summary
app.get('/api/meetings/:roomId/summary', (req, res) => {
  const roomId = req.params.roomId;
  const transcripts = meetingTranscripts[roomId];
  
  if (!transcripts || transcripts.length === 0) {
    return res.json({ summary: 'No transcripts available to summarize for this meeting.', actionItems: [] });
  }

  // Mock LLM generation delay & response since no API key given
  setTimeout(() => {
    const fullText = transcripts.map(t => `${t.user}: ${t.text}`).join('\n');
    res.json({
      summary: `This is a simulated AI summary of the long conversation. Subjects discussed:\n${fullText.substring(0, 100)}...`,
      actionItems: ['Follow up on discussed topics', 'Send finalized report to team']
    });
  }, 1500);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Backend securely running on port ${PORT}`);
});
