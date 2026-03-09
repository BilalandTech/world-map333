// Initialize the map
var map = L.map('map', {
    center: [20, 0],
    zoom: 2,
    minZoom: 1,
    maxZoom: 18,
    zoomControl: false,
    tap: true, // Enable tap for mobile
    tapTolerance: 15 // Better touch tolerance
});

// Define different tile layers
var baseLayers = {
    "Standard": L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19
    }),
    "Satellite": L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
        maxZoom: 18
    }),
    "Terrain": L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
        attribution: 'Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, <a href="http://viewfinderpanoramas.org">SRTM</a> | Map style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC-BY-SA</a>)',
        maxZoom: 17
    }),
    "Light": L.tileLayer('https://cartodb-basemaps-{s}.global.ssl.fastly.net/light_all/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="http://cartodb.com/attributions">CartoDB</a>',
        subdomains: 'abcd',
        maxZoom: 19
    })
};

// Add default layer
baseLayers["Light"].addTo(map);

// Add layer control
L.control.layers(baseLayers).addTo(map);

// Add zoom controls
L.control.zoom({
    position: 'topright'
}).addTo(map);

// Add fullscreen control
L.control.fullscreen({
    position: 'topright',
    title: 'Show me the fullscreen!',
    titleCancel: 'Exit fullscreen mode'
}).addTo(map);

// Add geocoder (search)
L.Control.geocoder({
    position: 'topleft',
    placeholder: 'Search for places...',
    defaultMarkGeocode: false
}).on('markgeocode', function(e) {
    var bbox = e.geocode.bbox;
    var poly = e.geocode.geocode;
    map.fitBounds(poly.getBounds());
    L.marker(poly.getBounds().getCenter())
        .addTo(map)
        .bindPopup(e.geocode.name)
        .openPopup();
}).addTo(map);

// Add scale control
L.control.scale({
    position: 'bottomleft',
    imperial: true
}).addTo(map);

// Global variables for country search
var countriesLayer;
var countriesData = [];
var selectedCountry = null;

// Load country boundaries
fetch('https://raw.githubusercontent.com/johan/world.geo.json/master/countries.geo.json')
    .then(response => {
        if (!response.ok) {
            throw new Error('Failed to load country data');
        }
        return response.json();
    })
    .then(data => {
        countriesData = data.features;

        countriesLayer = L.geoJSON(data, {
            style: {
                fillColor: 'rgba(255, 255, 255, 0.05)',
                weight: 0.5,
                opacity: 0.3,
                color: 'rgba(0, 0, 0, 0.1)',
                fillOpacity: 0.05
            },
            className: 'country-boundary',
            onEachFeature: function(feature, layer) {
                layer.on('mouseover', function(e) {
                    if (!selectedCountry || selectedCountry !== feature.properties.name) {
                        var layer = e.target;
                        layer.setStyle({
                            weight: 1,
                            color: '#4285f4',
                            fillOpacity: 0.1
                        });
                    }
                    // Update search input with country name on hover
                    document.getElementById('country-search').placeholder = '🌍 ' + feature.properties.name;
                });
                layer.on('mouseout', function(e) {
                    if (!selectedCountry || selectedCountry !== e.target.feature.properties.name) {
                        countriesLayer.resetStyle(e.target);
                    }
                    // Reset placeholder
                    if (selectedCountry) {
                        document.getElementById('country-search').placeholder = 'Search cities in ' + selectedCountry + '...';
                    } else {
                        document.getElementById('country-search').placeholder = 'Search for places...';
                    }
                });
                layer.on('click', function(e) {
                    selectCountry(feature.properties.name, e.target);
                });
            }
        }).addTo(map);

        // Initialize country search after data is loaded
        initializeCountrySearch();
    })
    .catch(error => {
        console.log('Error loading country boundaries:', error);
        // Initialize search without country data
        initializeCountrySearch();
    });

// Function to select a country from search
function selectCountryFromSearch(countryName) {
    // Find the country layer
    let selectedLayer = null;
    countriesLayer.eachLayer(function(layer) {
        if (layer.feature.properties.name === countryName) {
            selectedLayer = layer;
        }
    });
    selectCountry(countryName, selectedLayer);
}

// Function to select a country
function selectCountry(countryName, layer) {
    // Reset previous selection
    if (selectedCountry && countriesLayer) {
        countriesLayer.eachLayer(function(layer) {
            countriesLayer.resetStyle(layer);
        });
    }

    selectedCountry = countryName;

    // Highlight selected country
    if (layer) {
        layer.setStyle({
            fillColor: 'rgba(255, 215, 0, 0.3)',
            weight: 3,
            color: '#ffd700',
            fillOpacity: 0.3
        });
    }

    // Zoom to country
    if (layer) {
        map.fitBounds(layer.getBounds(), { padding: [20, 20] });
    }

    // Update info panel
    document.getElementById('country-search').value = '';
    document.getElementById('country-search').placeholder = 'Search cities in ' + countryName + '...';
}

// Function to clear country selection
function clearCountrySelection() {
    selectedCountry = null;
    if (countriesLayer) {
        countriesLayer.eachLayer(function(layer) {
            countriesLayer.resetStyle(layer);
        });
    }
    document.getElementById('country-search').value = '';
    document.getElementById('country-search').placeholder = 'Search for places...';
    map.setView([20, 0], 2);
}

// Country search functionality
function initializeCountrySearch() {
    const searchInput = document.getElementById('country-search');
    const searchResults = document.getElementById('search-results');
    let currentFocus = -1;

    // Search input event listeners
    searchInput.addEventListener('input', function(e) {
        const query = e.target.value.toLowerCase().trim();
        searchResults.innerHTML = '';
        currentFocus = -1;

        if (query.length < 2) {
            searchResults.style.display = 'none';
            return;
        }

        let allMatches = [];

        if (!selectedCountry) {
            // No country selected - show countries and cities
            const countryMatches = countriesData && countriesData.length > 0 ? countriesData.filter(country =>
                country.properties.name.toLowerCase().includes(query)
            ).slice(0, 5) : []; // Limit to 5 countries

            const cityMatches = cities.filter(city =>
                city.name.toLowerCase().includes(query) ||
                city.country.toLowerCase().includes(query)
            ).slice(0, 5); // Limit to 5 cities

            // Add countries to results
            countryMatches.forEach(country => {
                allMatches.push({
                    type: 'country',
                    name: country.properties.name,
                    data: country
                });
            });

            // Add cities to results
            cityMatches.forEach(city => {
                allMatches.push({
                    type: 'city',
                    name: city.name,
                    country: city.country,
                    data: city
                });
            });
        } else {
            // Country selected - show only cities within that country
            const cityMatches = cities.filter(city =>
                city.country === selectedCountry &&
                (city.name.toLowerCase().includes(query) ||
                 city.country.toLowerCase().includes(query))
            ).slice(0, 10); // Show more cities when filtered

            // Add cities to results
            cityMatches.forEach(city => {
                allMatches.push({
                    type: 'city',
                    name: city.name,
                    country: city.country,
                    data: city
                });
            });

            // Add clear selection option
            if (query.length === 0 || allMatches.length === 0) {
                allMatches.unshift({
                    type: 'clear',
                    name: 'Clear Country Selection',
                    data: null
                });
            }
        }

        if (allMatches.length > 0) {
            allMatches.forEach((match, index) => {
                const resultDiv = document.createElement('div');
                resultDiv.className = 'search-result';

                if (match.type === 'country') {
                    resultDiv.innerHTML = `
                        <div style="display: flex; align-items: center; width: 100%;">
                            <span style="margin-right: 12px; font-size: 18px;">🌍</span>
                            <div style="flex: 1;">
                                <div style="font-weight: 600; color: #333;">${match.name}</div>
                                <div style="font-size: 12px; color: #666;">Country</div>
                            </div>
                            <span class="country-indicator">COUNTRY</span>
                        </div>
                    `;
                } else if (match.type === 'city') {
                    resultDiv.innerHTML = `
                        <div style="display: flex; align-items: center; width: 100%;">
                            <span style="margin-right: 12px; font-size: 18px;">🏙️</span>
                            <div style="flex: 1;">
                                <div style="font-weight: 600; color: #333;">${match.name}</div>
                                <div style="font-size: 12px; color: #666;">${match.country} • City</div>
                            </div>
                            <span class="city-indicator">CITY</span>
                        </div>
                    `;
                } else if (match.type === 'clear') {
                    resultDiv.innerHTML = `
                        <div style="display: flex; align-items: center; width: 100%;">
                            <span style="margin-right: 12px; font-size: 18px;">🔄</span>
                            <div style="flex: 1;">
                                <div style="font-weight: 600; color: #333;">${match.name}</div>
                                <div style="font-size: 12px; color: #666;">Return to global search</div>
                            </div>
                        </div>
                    `;
                }

                resultDiv.addEventListener('click', function() {
                    if (match.type === 'country') {
                        selectCountryFromSearch(match.name);
                    } else if (match.type === 'city') {
                        selectCityFromSearch(match.data);
                    } else if (match.type === 'clear') {
                        clearCountrySelection();
                    }
                    searchInput.value = match.name;
                    searchResults.style.display = 'none';
                });
                searchResults.appendChild(resultDiv);
            });
            searchResults.style.display = 'block';
        } else {
            searchResults.style.display = 'none';
        }
    });

    // Keyboard navigation
    searchInput.addEventListener('keydown', function(e) {
        const results = searchResults.getElementsByClassName('search-result');

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            currentFocus++;
            if (currentFocus >= results.length) currentFocus = 0;
            highlightResult(results, currentFocus);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            currentFocus--;
            if (currentFocus < 0) currentFocus = results.length - 1;
            highlightResult(results, currentFocus);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (currentFocus >= 0 && results[currentFocus]) {
                results[currentFocus].click();
            }
        } else if (e.key === 'Escape') {
            searchResults.style.display = 'none';
            currentFocus = -1;
        }
    });

    // Hide results when clicking outside
    document.addEventListener('click', function(e) {
        if (!searchInput.contains(e.target) && !searchResults.contains(e.target)) {
            searchResults.style.display = 'none';
            currentFocus = -1;
        }
    });

    // Touch events for mobile
    searchInput.addEventListener('touchstart', function(e) {
        e.target.focus();
    });
}

function highlightResult(results, index) {
    // Remove previous highlighting
    for (let i = 0; i < results.length; i++) {
        results[i].classList.remove('highlighted');
    }
    // Add highlighting to current
    if (results[index]) {
        results[index].classList.add('highlighted');
    }
}

function selectCityFromSearch(city) {
    // Clear any selected country
    if (selectedCountry && countriesLayer) {
        countriesLayer.eachLayer(function(layer) {
            countriesLayer.resetStyle(layer);
        });
    }
    selectedCountry = null;

    // Zoom to city
    map.setView([city.lat, city.lng], 10);

    // Find and open the city's popup
    cities.forEach(function(c) {
        if (c.name === city.name && c.country === city.country) {
            // Create a temporary marker to show popup
            var tempMarker = L.marker([c.lat, c.lng], { icon: cityIcon })
                .addTo(map)
                .bindPopup(`
                    <div style="font-family: Roboto, Arial, sans-serif; padding: 12px; min-width: 200px;">
                        <div style="font-size: 16px; font-weight: 500; color: #202124; margin-bottom: 4px;">${c.name}</div>
                        <div style="font-size: 14px; color: #5f6368;">${c.country}</div>
                        <div style="font-size: 12px; color: #80868b; margin-top: 4px;">Population: ${c.population}</div>
                    </div>
                `)
                .openPopup();

            // Remove the temporary marker after popup closes
            tempMarker.on('popupclose', function() {
                map.removeLayer(tempMarker);
            });
        }
    });
}

// Enhanced city markers with custom icons
var cityIcon = L.divIcon({
    className: 'custom-marker',
    html: '<div style="width: 20px; height: 20px; background: #ea4335; border: 2px solid #fff; border-radius: 50% 50% 50% 0; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3); transform: rotate(-45deg);"><div style="width: 12px; height: 12px; background: #ea4335; border-radius: 50%; margin: 4px; transform: rotate(45deg);"></div></div>',
    iconSize: [20, 20],
    iconAnchor: [10, 20]
});

var cities = [
    { name: "New York", lat: 40.7128, lng: -74.0060, population: "8.3M", country: "USA" },
    { name: "London", lat: 51.5074, lng: -0.1278, population: "8.9M", country: "UK" },
    { name: "Tokyo", lat: 35.6762, lng: 139.6503, population: "13.9M", country: "Japan" },
    { name: "Sydney", lat: -33.8688, lng: 151.2093, population: "5.3M", country: "Australia" },
    { name: "Rio de Janeiro", lat: -22.9068, lng: -43.1729, population: "6.7M", country: "Brazil" },
    { name: "Cairo", lat: 30.0444, lng: 31.2357, population: "9.5M", country: "Egypt" },
    { name: "Mumbai", lat: 19.0760, lng: 72.8777, population: "20.7M", country: "India" },
    { name: "Beijing", lat: 39.9042, lng: 116.4074, population: "21.5M", country: "China" },
    { name: "Paris", lat: 48.8566, lng: 2.3522, population: "2.2M", country: "France" },
    { name: "Dubai", lat: 25.2048, lng: 55.2708, population: "3.5M", country: "UAE" },
    { name: "Singapore", lat: 1.3521, lng: 103.8198, population: "5.7M", country: "Singapore" },
    { name: "Istanbul", lat: 41.0082, lng: 28.9784, population: "15.5M", country: "Turkey" }
];

cities.forEach(function(city) {
    L.marker([city.lat, city.lng], { icon: cityIcon })
        .addTo(map)
        .bindPopup(`
            <div style="font-family: Roboto, Arial, sans-serif; padding: 12px; min-width: 200px;">
                <div style="font-size: 16px; font-weight: 500; color: #202124; margin-bottom: 4px;">${city.name}</div>
                <div style="font-size: 14px; color: #5f6368;">${city.country}</div>
                <div style="font-size: 12px; color: #80868b; margin-top: 4px;">Population: ${city.population}</div>
            </div>
        `);
});

// Add geolocation control
L.control.locate({
    position: 'topright',
    strings: {
        title: "Show me where I am"
    },
    locateOptions: {
        enableHighAccuracy: true
    }
}).addTo(map);

// Make the map responsive
window.addEventListener('resize', function() {
    map.invalidateSize();
});

// Add loading animation
map.on('loading', function() {
    document.body.style.cursor = 'wait';
});

map.on('load', function() {
    document.body.style.cursor = 'default';
});

// Add keyboard shortcuts
document.addEventListener('keydown', function(e) {
    if (e.key === 'f' && e.ctrlKey) {
        e.preventDefault();
        map.toggleFullscreen();
    }
    // Clear country selection with Escape
    if (e.key === 'Escape' && selectedCountry) {
        clearCountrySelection();
    }
});

// Mobile-specific enhancements
if ('ontouchstart' in window) {
    // Disable double-click zoom on mobile for better UX
    map.doubleClickZoom.disable();

    // Add touch-friendly gestures
    map.on('touchstart', function() {
        // Handle touch interactions
    });
}
