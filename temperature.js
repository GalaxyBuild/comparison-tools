const API_KEY = '24c83d2fbd1a201d92ff1cc6bdcd3b1a';

// Build a readable name: "City, State, Country".
function formatCityLabel(city) {
    const state = city.state ? `, ${city.state}` : '';
    return `${city.name}${state}, ${city.country}`;
}

$(document).ready(function () {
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

        window.temp1_data = null;
        window.temp2_data = null;
        $('#statsSection').hide();

        Promise.all([getTemp(city1, 'temp1'), getTemp(city2, 'temp2')])
            .then(([result1, result2]) => {
                if (result1 && result2) showComparison();
            });
    });
});

function getTemp(city, elementId) {
    const { lat, lon } = city;
    const cityName = formatCityLabel(city);

    return fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`)
        .then(res => {
            if (!res.ok) throw new Error('Temperature data not available');
            return res.json();
        })
        .then(data => {
            const tempC = Math.round(data.main.temp);
            const tempF = Math.round((tempC * 9 / 5) + 32);
            $(`#${elementId}`).text(`${cityName}: ${tempC}°C / ${tempF}°F`);
            const result = { temp: tempC, name: cityName };
            window[elementId + '_data'] = result;
            return result;
        })
        .catch(err => {
            window[elementId + '_data'] = null;
            $(`#${elementId}`).text(`Error: ${err.message}`);
            return null;
        });
}

function showComparison() {
    const t1 = window.temp1_data;
    const t2 = window.temp2_data;
    const diff = Math.abs(t1.temp - t2.temp);
    let warmer = "";

    if (t1.temp > t2.temp) {
        warmer = `${t1.name} is ${diff}°C warmer than ${t2.name}.`;
    } else if (t2.temp > t1.temp) {
        warmer = `${t2.name} is ${diff}°C warmer than ${t1.name}.`;
    } else {
        warmer = `${t1.name} and ${t2.name} are the same temperature.`;
    }

    $('#tempDiff').text(`${diff}°C`);
    $('#relativeTemp').text(warmer);
    $('#statsSection').show();
}
