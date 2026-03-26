import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { createPlan, suggestPlace } from '../services/groups';
import PlaceSearch from './PlaceSearch';

function CreatePlan() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    planned_date: ''
  });
  const [loading, setLoading] = useState(false);
  const [showPlaceSearch, setShowPlaceSearch] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState(null);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const plan = await createPlan({
        ...formData,
        group_id: parseInt(groupId)
      });

      if (selectedPlace) {
        await suggestPlace(plan.id, {
          place_name: selectedPlace.name,
          place_address: selectedPlace.address,
          place_lat: selectedPlace.lat,
          place_lng: selectedPlace.lng,
          place_photo: selectedPlace.photo,
          place_rating: selectedPlace.rating
        });
      }
      navigate(`/plans/${plan.id}`);
    } catch (error) {
      alert('Error creating plan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="form-page">
      <h1 className="page-title" style={{ marginBottom: '20px' }}>Create New Plan</h1>
      
      <div className="card">
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Plan Title *</label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g., Friday Night Dinner"
              required
            />
          </div>

          <div className="form-group">
            <label>Description (Optional)</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="What's the plan?"
              rows="3"
            />
          </div>

          <div className="form-group">
            <label>Date & Time (Optional)</label>
            <input
              type="datetime-local"
              name="planned_date"
              value={formData.planned_date}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label>Pick First Place From Map (Optional)</label>
            {!selectedPlace ? (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setShowPlaceSearch(true)}
                style={{ width: '100%' }}
              >
                Open Map Picker
              </button>
            ) : (
              <div className="place-card selected">
                <div className="place-name">{selectedPlace.name}</div>
                <div className="place-address">{selectedPlace.address}</div>
                <div className="page-actions" style={{ marginTop: '10px' }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setShowPlaceSearch(true)}
                  >
                    Change Place
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => setSelectedPlace(null)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}
          </div>

          {showPlaceSearch && (
            <div style={{ marginBottom: '14px' }}>
              <PlaceSearch
                onSelect={(place) => {
                  setSelectedPlace(place);
                  setShowPlaceSearch(false);
                }}
                onClose={() => setShowPlaceSearch(false)}
              />
            </div>
          )}

          <button 
            type="submit" 
            className="btn btn-primary" 
            style={{ width: '100%' }}
            disabled={loading}
          >
            {loading ? 'Creating...' : 'Create Plan'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default CreatePlan;
