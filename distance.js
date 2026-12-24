const API_KEY = '24c83d2fbd1a201d92ff1cc6bdcd3b1a';

// Build a readable name: "City, State, Country".
function formatCityLabel(city) {
    const state = city.state ? `, ${city.state}` : '';
    return `${city.name}${state}, ${city.country}`;
}

$(document).ready(function () {
    initMap();

    // Search cities with the Geocoding API. It returns every match with its
    // state and country, so cities with the same name can be told apart.
    $('#city1, #city2').autocomplete({
        source: function (request, response) {
            const query = request.term.trim();
            if (query.length < 2) return response([]);

            fetch(`https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=5&appid=${API_KEY}`)
                .then(res => {
                    if (!res.ok) throw new Error('City search failed');
                    return res.json();
                })
                .then(list => {
                    // Drop duplicate results that point to the same place.
                    // The API sometimes returns one city twice with slightly
                    // different coordinates (for example, Paris, France).
                    const unique = [];
                    list.forEach(item => {
                        const label = formatCityLabel(item);
                        const isSamePlace = unique.some(other => {
                            if (formatCityLabel(other) !== label) return false;
                            const dLat = other.lat - item.lat;
                            const dLon = (other.lon - item.lon) * Math.cos(item.lat * Math.PI / 180);
                            return Math.sqrt(dLat * dLat + dLon * dLon) < 0.5;
                        });
                        if (!isSamePlace) unique.push(item);
                    });

                    // A dropdown label must be unique. If two different places
                    // still share a label, add their coordinates so the user
                    // can pick the right one.
                    const labels = unique.map(formatCityLabel);
                    const labelCounts = {};
                    labels.forEach(label => {
                        labelCounts[label] = (labelCounts[label] || 0) + 1;
                    });

                    response(unique.map((city, index) => {
                        let label = labels[index];
                        if (labelCounts[label] > 1) {
                            label += ` (${city.lat.toFixed(2)}, ${city.lon.toFixed(2)})`;
                        }
                        return {
                            label: label,
                            value: label,
                            cityData: city
                        };
                    }));
                })
                .catch(() => response([]));
        },
        minLength: 2,
        delay: 250,
        select: function (event, ui) {
            $(this).data('selectedCity', ui.item.cityData);
            $(this).data('selectedLabel', ui.item.label);
        }
    });

    // If the user edits the text after picking a city, forget the old pick.
    // This stops the tool from comparing a city the input no longer shows.
    $('#city1, #city2').on('input', function () {
        if ($(this).val() !== $(this).data('selectedLabel')) {
            $(this).removeData('selectedCity').removeData('selectedLabel');
        }
    });

    $('#compareBtn').on('click', function () {
        const city1 = $('#city1').data('selectedCity');
        const city2 = $('#city2').data('selectedCity');

        if (!city1 || !city2) {
            alert('Please select two cities from the dropdown.');
            return;
        }

        $('#statsSection').hide();

        const label1 = formatCityLabel(city1);
        const label2 = formatCityLabel(city2);
        const km = haversineKm(city1, city2);

        $('#distanceValue').text(formatDistance(km));
        showOnMap(city1, city2, label1, label2);

        Promise.all([getTimezoneOffset(city1), getTimezoneOffset(city2)])
            .then(([offset1, offset2]) => {
                $('#loc1').text(offset1 === null ? `${label1}: —` : `${label1}: ${formatLocalTime(offset1)} local time`);
                $('#loc2').text(offset2 === null ? `${label2}: —` : `${label2}: ${formatLocalTime(offset2)} local time`);
                $('#timeDiff').text(describeTimeDifference(offset1, offset2, label1, label2));
                $('#statsSection').show();
            });
    });
});

// Straight-line distance between two points, in kilometers.
function haversineKm(a, b) {
    const R = 6371;
    const toRad = deg => deg * Math.PI / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLon = toRad(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
}

function formatDistance(km) {
    const miles = km * 0.621371;
    const kmShown = km >= 100 ? Math.round(km) : Math.round(km * 10) / 10;
    const miShown = miles >= 100 ? Math.round(miles) : Math.round(miles * 10) / 10;
    return `${kmShown.toLocaleString()} km / ${miShown.toLocaleString()} mi`;
}

// The weather API gives the time zone offset of a place, in seconds from UTC.
function getTimezoneOffset(city) {
    return fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${city.lat}&lon=${city.lon}&appid=${API_KEY}`)
        .then(res => {
            if (!res.ok) throw new Error('Time data not available');
            return res.json();
        })
        .then(data => (typeof data.timezone === 'number' ? data.timezone : null))
        .catch(() => null);
}

function formatLocalTime(offsetSeconds) {
    const now = new Date(Date.now() + offsetSeconds * 1000);
    const hh = String(now.getUTCHours()).padStart(2, '0');
    const mm = String(now.getUTCMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
}

function describeTimeDifference(offset1, offset2, label1, label2) {
    if (offset1 === null || offset2 === null) return 'Time data not available.';

    const diff = offset1 - offset2;
    if (diff === 0) return 'Both cities are in the same time zone.';

    const abs = Math.abs(diff);
    const hours = Math.floor(abs / 3600);
    const minutes = Math.round((abs % 3600) / 60);
    const parts = [];
    if (hours) parts.push(`${hours} hour${hours === 1 ? '' : 's'}`);
    if (minutes) parts.push(`${minutes} minute${minutes === 1 ? '' : 's'}`);
    const amount = parts.join(' ');

    return diff > 0
        ? `${label1} is ${amount} ahead of ${label2}.`
        : `${label2} is ${amount} ahead of ${label1}.`;
}

// Leaflet map. It starts on the whole world and updates after each compare.
let map = null;
let mapLayer = null;

function initMap() {
    if (typeof L === 'undefined') return;

    map = L.map('map', { worldCopyJump: true }).setView([20, 0], 2);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    mapLayer = L.layerGroup().addTo(map);
}

function showOnMap(city1, city2, label1, label2) {
    if (!map) return;

    mapLayer.clearLayers();

    const point1 = L.latLng(city1.lat, city1.lon);
    const point2 = L.latLng(city2.lat, city2.lon);

    L.marker(point1).bindPopup(label1).addTo(mapLayer);
    L.marker(point2).bindPopup(label2).addTo(mapLayer);
    L.polyline([point1, point2], {
        color: '#0d6efd',
        weight: 3,
        dashArray: '8 8'
    }).addTo(mapLayer);

    map.fitBounds([point1, point2], { padding: [40, 40] });
    map.invalidateSize();
}
