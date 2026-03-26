import React, { useEffect, useRef, useState } from 'react';
import { FaSearch, FaMapMarkerAlt } from 'react-icons/fa';

function PlaceSearch({ onSelect, onClose }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [mapError, setMapError] = useState('');
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);

  useEffect(() => {
    if (!window.L || !mapElRef.current || mapRef.current) return;

    const map = window.L.map(mapElRef.current).setView([40.7128, -74.006], 12);
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);

    markersLayerRef.current = window.L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markersLayerRef.current) return;

    markersLayerRef.current.clearLayers();
    if (!results.length) return;

    const bounds = [];
    results.forEach((place) => {
      if (typeof place.lat !== 'number' || typeof place.lng !== 'number') return;

      const marker = window.L.marker([place.lat, place.lng]).addTo(markersLayerRef.current);
      marker.bindPopup(`<strong>${place.name}</strong><br/>${place.address}`);
      marker.on('click', () => {
        setSelectedPlace(place);
      });
      bounds.push([place.lat, place.lng]);
    });

    if (bounds.length) {
      mapRef.current.fitBounds(bounds, { padding: [35, 35] });
    }
  }, [results]);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    setSearching(true);
    setMapError('');
    setSelectedPlace(null);

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=12&q=${encodeURIComponent(searchTerm.trim())}`
      );
      if (!response.ok) {
        throw new Error('Place lookup failed');
      }
      const data = await response.json();
      const normalized = data.map((item, index) => ({
        id: `${item.place_id}-${index}`,
        name: item.display_name.split(',')[0] || 'Unnamed place',
        address: item.display_name,
        lat: Number(item.lat),
        lng: Number(item.lon),
        rating: null,
        priceLevel: null,
        photo: null
      }));
      setResults(normalized);
      if (!normalized.length) {
        setMapError('No places found. Try a broader query.');
      }
    } catch (error) {
      setResults([]);
      setMapError('Live map search is unavailable right now. Please try again.');
    } finally {
      setSearching(false);
    }
  };

  const selectFromList = (place) => {
    setSelectedPlace(place);
    if (mapRef.current && typeof place.lat === 'number' && typeof place.lng === 'number') {
      mapRef.current.setView([place.lat, place.lng], 15);
    }
  };

  return (
    <div className="place-search">
      <div className="page-header">
        <h3>Find a Place</h3>
        <button onClick={onClose} className="btn btn-outline" type="button">
          Close
        </button>
      </div>

      <form onSubmit={handleSearch} style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '10px' }}>
          <input
            type="text"
            placeholder="Search for restaurants, bars, clubs..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ flex: 1 }}
          />
          <button type="submit" className="btn btn-primary">
            <FaSearch />
          </button>
        </div>
      </form>

      {searching && <div className="empty-state">Searching...</div>}
      {mapError && <div className="alert alert-error">{mapError}</div>}

      <div className="map-picker">
        <div ref={mapElRef} className="map-canvas" />
      </div>

      {selectedPlace && (
        <div className="card" style={{ marginTop: '10px' }}>
          <h4>Selected on map</h4>
          <div className="place-name">{selectedPlace.name}</div>
          <div className="place-address">{selectedPlace.address}</div>
          <button
            type="button"
            className="btn btn-primary"
            style={{ marginTop: '10px' }}
            onClick={() => onSelect(selectedPlace)}
          >
            Use This Place
          </button>
        </div>
      )}

      {results.length > 0 && (
        <div>
          <h4>Map Results</h4>
          {results.map((place) => (
            <div
              key={place.id}
              className={`place-card ${selectedPlace?.id === place.id ? 'selected' : ''}`}
              onClick={() => selectFromList(place)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <div>
                  <div className="place-name">{place.name}</div>
                  <div className="place-address">
                    <FaMapMarkerAlt /> {place.address}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  {place.rating ? <div className="place-rating">* {place.rating}</div> : <div className="text-muted">Map</div>}
                  {place.priceLevel ? (
                    <div className="text-muted" style={{ fontSize: '0.9rem' }}>
                      {'$'.repeat(place.priceLevel)}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default PlaceSearch;
