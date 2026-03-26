import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  suggestPlace,
  votePlace,
  confirmPlan,
  getPlanMessages,
  getPlanById,
  getMyGroups
} from '../services/groups';
import PlaceSearch from './PlaceSearch';
import Chat from './Chat';
import SplitBill from './SplitBill';
import { FaMapMarkerAlt, FaVoteYea, FaCheck, FaComments, FaMoneyBill } from 'react-icons/fa';

function PlanDetail() {
  const { planId } = useParams();
  const navigate = useNavigate();
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('places');
  const [suggestions, setSuggestions] = useState([]);
  const [userVote, setUserVote] = useState(null);
  const [showPlaceSearch, setShowPlaceSearch] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [groupMembers, setGroupMembers] = useState([]);
  const ws = useRef(null);
  const currentUserId = parseInt(localStorage.getItem('userId') || '0', 10);

  useEffect(() => {
    loadPlan();
  }, [planId]);

  useEffect(() => {
    loadChatHistory();
  }, [planId]);

  useEffect(() => {
    if (plan) {
      connectWebSocket();
    }
    return () => {
      if (ws.current) {
        ws.current.close();
      }
    };
  }, [plan]);

  const loadPlan = async () => {
    try {
      const userId = localStorage.getItem('userId');
      const [planData, groups] = await Promise.all([getPlanById(planId), getMyGroups()]);

      setPlan(planData);
      setSuggestions(planData.place_suggestions || []);

      const currentGroup = groups.find((g) => g.id === planData.group_id);
      setGroupMembers(currentGroup?.members || []);

      const existingVote = (planData.place_suggestions || []).find((s) =>
        s.votes?.some((v) => v.user_id === parseInt(userId, 10))
      );
      setUserVote(existingVote?.id || null);
    } catch (error) {
      console.error('Error loading plan:', error);
    } finally {
      setLoading(false);
    }
  };

  const connectWebSocket = () => {
    const userId = localStorage.getItem('userId');
    if (!userId) return;

    if (ws.current) {
      ws.current.close();
    }

    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    ws.current = new WebSocket(`${protocol}://localhost:8000/ws/plan/${planId}/${userId}`);

    ws.current.onopen = () => {
      setWsConnected(true);
    };

    ws.current.onclose = () => {
      setWsConnected(false);
    };

    ws.current.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    ws.current.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setChatMessages((prev) => {
          const messageId = data.id ?? `${data.timestamp}-${data.user_id}-${data.message}`;
          const exists = prev.some((msg) => String(msg.id) === String(messageId));
          if (exists) return prev;
          return [...prev, { ...data, id: messageId }];
        });
      } catch (error) {
        console.error('Invalid chat message payload:', error);
      }
    };
  };

  const loadChatHistory = async () => {
    try {
      const messages = await getPlanMessages(planId);
      setChatMessages(
        messages.map((msg) => ({
          ...msg,
          id: msg.id ?? `${msg.timestamp}-${msg.user_id}-${msg.message}`
        }))
      );
    } catch (error) {
      console.error('Error loading chat history:', error);
      setChatMessages([]);
    }
  };

  const handleSendChatMessage = (message) => {
    const text = message.trim();
    if (!text || !ws.current || ws.current.readyState !== WebSocket.OPEN) return;
    ws.current.send(JSON.stringify({ message: text }));
  };

  const handleSuggestPlace = async (place) => {
    try {
      await suggestPlace(planId, {
        place_name: place.name,
        place_address: place.address,
        place_lat: place.lat,
        place_lng: place.lng,
        place_photo: place.photo,
        place_rating: place.rating
      });
      loadPlan();
      setShowPlaceSearch(false);
    } catch (error) {
      alert('Error suggesting place');
    }
  };

  const handleVote = async (suggestionId) => {
    try {
      await votePlace(planId, suggestionId);
      setUserVote(suggestionId);

      setSuggestions((prev) =>
        prev.map((s) => {
          if (s.id === suggestionId) {
            return { ...s, vote_count: (s.vote_count || 0) + 1 };
          }
          if (s.id === userVote) {
            return { ...s, vote_count: (s.vote_count || 1) - 1 };
          }
          return s;
        })
      );
    } catch (error) {
      alert('Error voting');
    }
  };

  const handleConfirmPlan = async (placeName, placeAddress) => {
    try {
      await confirmPlan(planId, placeName, placeAddress);
      setPlan((prev) => ({ ...prev, status: 'confirmed' }));
    } catch (error) {
      alert('Error confirming plan');
    }
  };

  const getWinningSuggestion = () => {
    if (!suggestions.length) return null;
    return suggestions.reduce((max, s) => (s.vote_count > max.vote_count ? s : max));
  };

  if (loading) return <div className="loading">Loading plan...</div>;
  if (!plan) return <div className="loading">Plan not found</div>;

  const winningSuggestion = getWinningSuggestion();
  const mySuggestions = suggestions.filter((suggestion) => suggestion.suggested_by === currentUserId);

  return (
    <div>
      <div style={{ marginBottom: '20px' }}>
        <button className="btn btn-outline" onClick={() => navigate(-1)} style={{ marginBottom: '10px' }}>
          Back
        </button>

        <div className="page-header">
          <div>
            <h1 className="page-title">{plan.title}</h1>
            {plan.description && <p className="page-subtitle">{plan.description}</p>}
          </div>
          <span className={`status-badge status-${plan.status}`}>{plan.status}</span>
        </div>
      </div>

      {plan.status === 'voting' && winningSuggestion && (
        <div className="card" style={{ background: '#ecf8f1' }}>
          <h3>Current Leader</h3>
          <div className="page-header">
            <div>
              <strong>{winningSuggestion.place_name}</strong>
              <p className="text-muted">{winningSuggestion.place_address}</p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '1.85rem', color: '#2f9e62', fontWeight: 700 }}>
                {winningSuggestion.vote_count} votes
              </div>
              <button
                className="btn btn-success"
                onClick={() =>
                  handleConfirmPlan(winningSuggestion.place_name, winningSuggestion.place_address)
                }
              >
                <FaCheck /> Confirm This Place
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="tabs">
        <button
          className={`btn ${activeTab === 'places' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setActiveTab('places')}
        >
          <FaMapMarkerAlt /> Places
        </button>
        <button
          className={`btn ${activeTab === 'chat' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setActiveTab('chat')}
        >
          <FaComments /> Chat
        </button>
        <button
          className={`btn ${activeTab === 'bill' ? 'btn-primary' : 'btn-outline'}`}
          onClick={() => setActiveTab('bill')}
        >
          <FaMoneyBill /> Split Bill
        </button>
      </div>

      <div className="card">
        {activeTab === 'places' && (
          <div>
            <div className="page-header">
              <h2>Place Suggestions</h2>
              {plan.status === 'voting' && (
                <button className="btn btn-primary" onClick={() => setShowPlaceSearch(true)}>
                  + Suggest Place
                </button>
              )}
            </div>

            {showPlaceSearch && (
              <div style={{ marginBottom: '20px' }}>
                <PlaceSearch onSelect={handleSuggestPlace} onClose={() => setShowPlaceSearch(false)} />
              </div>
            )}

            {suggestions.length > 0 && (
              <div style={{ marginBottom: '20px' }}>
                <h3 style={{ marginBottom: '10px' }}>Places by you</h3>
                {mySuggestions.length === 0 ? (
                  <p className="text-muted">You have not suggested any places yet.</p>
                ) : (
                  mySuggestions.map((suggestion) => (
                    <div key={`mine-${suggestion.id}`} className="place-card">
                      <div className="place-name">{suggestion.place_name}</div>
                      <div className="place-address">{suggestion.place_address}</div>
                    </div>
                  ))
                )}
              </div>
            )}

            {suggestions.length === 0 ? (
              <p className="empty-state">No places suggested yet. Be the first to suggest.</p>
            ) : (
              suggestions.map((suggestion) => (
                <div key={suggestion.id} className={`place-card ${userVote === suggestion.id ? 'selected' : ''}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <div>
                      <div className="place-name">
                        {suggestion.place_name}
                        {suggestion.place_rating && (
                          <span className="place-rating"> * {suggestion.place_rating}</span>
                        )}
                      </div>
                      <div className="place-address">{suggestion.place_address}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span className="vote-count">
                        <FaVoteYea /> {suggestion.vote_count || 0} votes
                      </span>
                    </div>
                  </div>

                  {plan.status === 'voting' && (
                    <button
                      className={`btn ${userVote === suggestion.id ? 'btn-success' : 'btn-outline'}`}
                      style={{ marginTop: '10px', width: '100%' }}
                      onClick={() => handleVote(suggestion.id)}
                      disabled={userVote === suggestion.id}
                    >
                      {userVote === suggestion.id ? 'Voted' : 'Vote'}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'chat' && (
          <Chat messages={chatMessages} connected={wsConnected} onSendMessage={handleSendChatMessage} />
        )}

        {activeTab === 'bill' && <SplitBill planId={planId} members={groupMembers} />}
      </div>
    </div>
  );
}

export default PlanDetail;
