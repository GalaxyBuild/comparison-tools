const API_KEY = '24c83d2fbd1a201d92ff1cc6bdcd3b1a';

$(document).ready(function () {
    // Autocomplete using OpenWeatherMap find API
    $('#city1, #city2').autocomplete({
        source: function (request, response) {
            const query = request.term;
            if (query.length < 2) return;

            fetch(`https://api.openweathermap.org/data/2.5/find?q=${encodeURIComponent(query)}&appid=${API_KEY}`)
                .then(res => res.json())
                .then(data => {
                    const cities = data.list.map(item => {
                        const state = item.state ? `, ${item.state}` : '';
                        const country = item.sys.country;
                        const label = `${item.name}${state}, ${country}`;
                        return {
                            label: label,
                            value: label,
                            cityData: item
                        };
                    });
                    response(cities);
                })
                .catch(() => response([]));
        },
        minLength: 2,
        delay: 200,
        select: function (event, ui) {
            $(this).data('selectedCity', ui.item.cityData);
        }
    });

    $('#compareBtn').on('click', function () {
        const city1 = $('#city1').data('selectedCity');
        const city2 = $('#city2').data('selectedCity');

        if (!city1 || !city2) {
            alert('Please select two cities from the dropdown.');
            return;
        }

        getTemp(city1, 'temp1');
        getTemp(city2, 'temp2');
    });
});

function getTemp(city, elementId) {
    const { lat, lon } = city.coord;
    const cityName = city.name;
    const country = city.sys.country;
    const state = city.state || '';

    fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`)
        .then(res => {
            if (!res.ok) throw new Error('City not found');
            return res.json();
        })
        .then(data => {
            const tempC = Math.round(data.main.temp);
            const tempF = Math.round((tempC * 9 / 5) + 32);
            const display = `${cityName}${state ? ', ' + state : ''}, ${country}: ${tempC}°C / ${tempF}°F`;
            $(`#${elementId}`).text(display);
            window[elementId + '_data'] = { temp: tempC, name: `${cityName}${state ? ', ' + state : ''}, ${country}` };
            if (window.temp1_data && window.temp2_data) showComparison();
        })
        .catch(err => {
            $(`#${elementId}`).text(`Error: ${err.message}`);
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