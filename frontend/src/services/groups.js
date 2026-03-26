import api from './api';

export const createGroup = async (groupData) => {
  const response = await api.post('/groups', groupData);
  return response.data;
};

export const getMyGroups = async () => {
  const response = await api.get('/groups');
  return response.data;
};

// Fix the joinGroup function
export const joinGroup = async (inviteCode) => {
  try {
    const response = await api.post(`/groups/join/${inviteCode}`);
    return response.data;
  } catch (error) {
    console.error('Error joining group:', error);
    throw error;
  }
};

export const createPlan = async (planData) => {
  const response = await api.post('/plans', planData);
  return response.data;
};

export const getGroupPlans = async (groupId) => {
  const response = await api.get(`/groups/${groupId}/plans`);
  return response.data;
};

export const getPlanById = async (planId) => {
  const response = await api.get(`/plans/${planId}`);
  return response.data;
};

export const suggestPlace = async (planId, placeData) => {
  const response = await api.post(`/plans/${planId}/suggest`, placeData);
  return response.data;
};

export const votePlace = async (planId, suggestionId) => {
  const response = await api.post(`/plans/${planId}/vote?suggestion_id=${suggestionId}`);
  return response.data;
};

export const confirmPlan = async (planId, placeName, placeAddress) => {
  const response = await api.post(`/plans/${planId}/confirm`, {
    place_name: placeName,
    place_address: placeAddress
  });
  return response.data;
};

export const getPlanMessages = async (planId) => {
  const response = await api.get(`/plans/${planId}/messages`);
  return response.data;
};

export const getPlanExpenses = async (planId) => {
  const response = await api.get(`/plans/${planId}/expenses`);
  return response.data;
};

export const addExpense = async (expenseData) => {
  const response = await api.post('/expenses', expenseData);
  return response.data;
};
