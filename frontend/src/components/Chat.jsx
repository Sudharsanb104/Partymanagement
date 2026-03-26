import React, { useState, useEffect, useRef } from 'react';

function Chat({ messages, connected, onSendMessage }) {
  const [newMessage, setNewMessage] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    onSendMessage(newMessage);
    setNewMessage('');
  };

  return (
    <div>
      <div style={{ marginBottom: '15px' }}>
        <h3>Group Chat</h3>
        <div className={`chat-status ${connected ? 'connected' : 'disconnected'}`}>
          {connected ? 'Connected' : 'Disconnected'}
        </div>
      </div>

      <div className="chat-container">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`message ${
              msg.user_id === parseInt(localStorage.getItem('userId'), 10) ? 'message-own' : 'message-other'
            }`}
          >
            <div className="message-sender">
              {msg.username || 'System'}
              <span className="message-time">
                {msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString() : ''}
              </span>
            </div>
            <div>{msg.message}</div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={sendMessage} style={{ display: 'flex', gap: '10px' }}>
        <input
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder="Type a message..."
          style={{ flex: 1 }}
          disabled={!connected}
        />
        <button type="submit" className="btn btn-primary" disabled={!connected || !newMessage.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}

export default Chat;
