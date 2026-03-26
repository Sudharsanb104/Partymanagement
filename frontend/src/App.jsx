import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Home from './components/Home';
import Login from './components/Login';
import Register from './components/Register';
import CreateGroup from './components/CreateGroup';
import GroupDetail from './components/GroupDetail';
import CreatePlan from './components/CreatePlan';
import PlanDetail from './components/PlanDetail';

function App() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="app">
      <Navbar />
      <div className="container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={!isAuthenticated ? <Login /> : <Navigate to="/" />} />
          <Route path="/register" element={!isAuthenticated ? <Register /> : <Navigate to="/" />} />
          <Route path="/groups/create" element={isAuthenticated ? <CreateGroup /> : <Navigate to="/login" />} />
          <Route path="/groups/:groupId" element={isAuthenticated ? <GroupDetail /> : <Navigate to="/login" />} />
          <Route path="/groups/:groupId/plans/create" element={isAuthenticated ? <CreatePlan /> : <Navigate to="/login" />} />
          <Route path="/plans/:planId" element={isAuthenticated ? <PlanDetail /> : <Navigate to="/login" />} />
        </Routes>
      </div>
    </div>
  );
}

export default App;