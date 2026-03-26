import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getMyGroups, joinGroup } from '../services/groups';
import { FaUsers, FaPlus } from 'react-icons/fa';

function Home() {
  const { isAuthenticated } = useAuth();
  const [groups, setGroups] = useState([]);
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [showJoinForm, setShowJoinForm] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [joinSuccess, setJoinSuccess] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      loadGroups();
    }
  }, [isAuthenticated]);

  const loadGroups = async () => {
    try {
      setLoading(true);
      const data = await getMyGroups();
      setGroups(data);
    } catch (error) {
      console.error('Error loading groups:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleJoinGroup = async (e) => {
    e.preventDefault();
    setJoinError('');
    setJoinSuccess('');

    if (!inviteCode.trim()) {
      setJoinError('Please enter an invite code');
      return;
    }

    try {
      const result = await joinGroup(inviteCode.toUpperCase());
      setJoinSuccess(`Successfully joined ${result.group.name}!`);
      setInviteCode('');
      setShowJoinForm(false);
      await loadGroups();
    } catch (error) {
      console.error('Join error:', error);
      if (error.response?.status === 404) {
        setJoinError('Invalid invite code. Please check and try again.');
      } else if (error.response?.status === 400) {
        setJoinError('You are already a member of this group.');
      } else {
        setJoinSuccess(`Successfully joined ${result.group.name}!`);
      }
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="hero">
        <div className="hero-deco hero-deco-left" />
        <div className="hero-deco hero-deco-right" />
        <h1 className="hero-title">PartyOut</h1>
        <p className="hero-text">
          Plan nights out with friends. Create groups, vote on places, and split bills in one place.
        </p>
        <div className="hero-actions">
          <Link to="/register" className="btn btn-primary">
            Get Started
          </Link>
          <Link to="/login" className="btn btn-success">
            Login
          </Link>
        </div>
      </div>
    );
  }

  if (loading) return <div className="loading">Loading your parties...</div>;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Your Groups</h1>
        <div className="page-actions">
          <button
            className="btn btn-success"
            onClick={() => {
              setShowJoinForm(!showJoinForm);
              setJoinError('');
              setJoinSuccess('');
            }}
          >
            Join with Code
          </button>
          <Link to="/groups/create" className="btn btn-primary">
            <FaPlus /> New Group
          </Link>
        </div>
      </div>

      {showJoinForm && (
        <div className="card form-page">
          <h3>Join a Group</h3>

          {joinError && <div className="alert alert-error">{joinError}</div>}
          {joinSuccess && <div className="alert alert-success">{joinSuccess}</div>}

          <form onSubmit={handleJoinGroup}>
            <div className="form-group">
              <input
                type="text"
                placeholder="Enter invite code (e.g., PARTY1234)"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                required
                maxLength={8}
                style={{ textTransform: 'uppercase' }}
              />
            </div>

            <div className="page-actions">
              <button type="submit" className="btn btn-primary">
                Join Group
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setShowJoinForm(false);
                  setInviteCode('');
                  setJoinError('');
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {groups.length === 0 ? (
        <div className="card empty-state">
          <FaUsers size={46} color="#0f766e" />
          <h3>No groups yet</h3>
          <p className="text-muted">Create a group to start planning nights out with friends.</p>
          <Link to="/groups/create" className="btn btn-primary">
            Create Your First Group
          </Link>
        </div>
      ) : (
        <div className="grid">
          {groups.map((group, index) => (
            <Link
              to={`/groups/${group.id}`}
              key={group.id}
              className="group-link"
              style={{ animation: `riseIn 0.5s ease ${index * 0.08}s both` }}
            >
              <div className="card group-card">
                <h3>{group.name}</h3>
                <p className="text-muted">{group.description || 'No description'}</p>
                <div className="page-header">
                  <span>
                    <FaUsers /> {group.members?.length || 0} members
                  </span>
                  <span className="code-pill">{group.invite_code}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default Home;
