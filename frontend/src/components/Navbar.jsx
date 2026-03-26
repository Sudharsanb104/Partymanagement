import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { FaUsers, FaGlassCheers, FaUserFriends } from 'react-icons/fa';

function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <Link to="/" className="navbar-brand">
        <FaGlassCheers /> PartyOut
      </Link>
      
      <div className="navbar-menu">
        {isAuthenticated ? (
          <>
            <Link to="/" className="navbar-item">Home</Link>
            <Link to="/groups/create" className="navbar-item button">
              <FaUsers /> Create Group
            </Link>
            <span className="navbar-user">
              <FaUserFriends /> {user?.username}
            </span>
            <button onClick={handleLogout} className="navbar-item">
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className="navbar-item">Login</Link>
            <Link to="/register" className="navbar-item button">Sign Up</Link>
          </>
        )}
      </div>
    </nav>
  );
}

export default Navbar;
