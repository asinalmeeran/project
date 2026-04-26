import React, { useRef, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { Eraser, Pen, Trash2 } from 'lucide-react';

const WS_URL = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:5000`;

export default function Whiteboard({ roomId }) {
  const canvasRef = useRef(null);
  const isDrawing = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });
  const socketRef = useRef(null);

  const [color, setColor] = useState('#6366F1');
  const [lineWidth, setLineWidth] = useState(4);
  const [tool, setTool] = useState('pen'); // pen | eraser

  useEffect(() => {
    socketRef.current = io(WS_URL);
    socketRef.current.emit('join-room', roomId, 'whiteboard-' + Math.random(), 'Whiteboard');

    socketRef.current.on('draw', (data) => {
      drawOnCanvas(data, false);
    });

    socketRef.current.on('clear-board', () => {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    });

    return () => socketRef.current.disconnect();
  }, [roomId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const resizeObserver = new ResizeObserver(() => {
      const imageData = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
      canvas.getContext('2d').putImageData(imageData, 0, 0);
    });
    resizeObserver.observe(canvas);
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    return () => resizeObserver.disconnect();
  }, []);

  const getPos = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    if (e.touches) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      };
    }
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const drawOnCanvas = (data, emit = true) => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = data.tool === 'eraser' ? '#0A0A0B' : data.color;
    ctx.lineWidth = data.tool === 'eraser' ? 24 : data.lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(data.x0, data.y0);
    ctx.lineTo(data.x1, data.y1);
    ctx.stroke();

    if (emit && socketRef.current) {
      socketRef.current.emit('draw', { roomId, ...data });
    }
  };

  const onMouseDown = (e) => {
    isDrawing.current = true;
    lastPos.current = getPos(e);
  };

  const onMouseMove = (e) => {
    if (!isDrawing.current) return;
    const pos = getPos(e);
    drawOnCanvas({
      x0: lastPos.current.x,
      y0: lastPos.current.y,
      x1: pos.x,
      y1: pos.y,
      color,
      lineWidth,
      tool
    });
    lastPos.current = pos;
  };

  const onMouseUp = () => { isDrawing.current = false; };

  const clearBoard = () => {
    const canvas = canvasRef.current;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    if (socketRef.current) socketRef.current.emit('clear-board', { roomId });
  };

  const COLORS = ['#6366F1', '#EC4899', '#10B981', '#F59E0B', '#EF4444', '#FFFFFF', '#000000'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '16px', gap: '12px' }}>
      {/* Toolbar */}
      <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px', flexWrap: 'wrap' }}>
        <button className={tool === 'pen' ? '' : 'secondary'} onClick={() => setTool('pen')} style={{ padding: '8px 16px' }}>
          <Pen size={16} /> Draw
        </button>
        <button className={tool === 'eraser' ? '' : 'secondary'} onClick={() => setTool('eraser')} style={{ padding: '8px 16px' }}>
          <Eraser size={16} /> Erase
        </button>

        <div style={{ width: 1, height: 28, background: 'rgba(255,255,255,0.1)' }} />

        {COLORS.map(c => (
          <div
            key={c}
            onClick={() => { setColor(c); setTool('pen'); }}
            style={{
              width: 24, height: 24, borderRadius: '50%', background: c,
              cursor: 'pointer',
              border: color === c && tool === 'pen' ? '3px solid white' : '2px solid rgba(255,255,255,0.2)',
              transition: 'transform 0.15s',
              transform: color === c ? 'scale(1.2)' : 'scale(1)'
            }}
          />
        ))}

        <div style={{ width: 1, height: 28, background: 'rgba(255,255,255,0.1)' }} />

        <input
          type="range" min="2" max="20" value={lineWidth}
          onChange={e => setLineWidth(Number(e.target.value))}
          style={{ width: 80, accentColor: 'var(--accent-color)', cursor: 'pointer' }}
        />
        <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{lineWidth}px</span>

        <button className="danger secondary" style={{ marginLeft: 'auto', padding: '8px 16px' }} onClick={clearBoard}>
          <Trash2 size={16} /> Clear
        </button>
      </div>

      {/* Canvas */}
      <div style={{ flex: 1, borderRadius: '12px', overflow: 'hidden', background: '#0A0A0B', border: '1px solid var(--panel-border)', cursor: tool === 'eraser' ? 'cell' : 'crosshair' }}>
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: '100%', display: 'block' }}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={onMouseUp}
          onTouchStart={onMouseDown}
          onTouchMove={onMouseMove}
          onTouchEnd={onMouseUp}
        />
      </div>
    </div>
  );
}
