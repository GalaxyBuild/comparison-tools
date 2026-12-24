let countryData = {};
const POP_YEARS = [2025, 2024, 2023];

async function fetchJson(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    return response.json();
}

async function fetchPopulation(year) {
    const data = await fetchJson(`https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?format=json&per_page=400&date=${year}`);
    if (!Array.isArray(data) || !Array.isArray(data[1])) throw new Error('Population data not available');

    const byCountry = new Map();
    data[1].forEach(row => {
        if (row.value !== null && row.value !== undefined) {
            byCountry.set(row.countryiso3code, row.value);
        }
    });
    return byCountry;
}

$(document).ready(async function () {
    try {
        const countries = await fetchJson('https://api.worldbank.org/v2/country?format=json&per_page=400');
        if (!Array.isArray(countries) || !Array.isArray(countries[1])) throw new Error('Country list not available');

        // Region groups (for example, "World") are not countries.
        const realCountries = countries[1].filter(country => country.region && country.region.id !== 'NA');

        // Use the newest year that has data for every country. If a year is
        // not complete, fall back to the older year.
        let populationByCountry = null;
        for (const year of POP_YEARS) {
            const byCountry = await fetchPopulation(year);
            if (realCountries.every(country => byCountry.has(country.id))) {
                populationByCountry = byCountry;
                break;
            }
        }
        if (!populationByCountry) throw new Error('Population data not available');

        const $country1 = $('#country1');
        const $country2 = $('#country2');

        realCountries.sort((a, b) => a.name.localeCompare(b.name));
        realCountries.forEach(country => {
            const name = country.name;
            const population = populationByCountry.get(country.id);
            const option = $('<option>').val(name).text(name);
            $country1.append(option);
            $country2.append(option.clone());
            countryData[name] = { population };
        });

        $country1.val('India');
        $country2.val('United States');
    } catch (error) {
        console.error('Error loading countries:', error);
        alert('Failed to load country data. Please try again later.');
    }

    $('#compareBtn').on('click', function () {
        const name1 = $('#country1').val();
        const name2 = $('#country2').val();

        const pop1 = countryData[name1]?.population || 0;
        const pop2 = countryData[name2]?.population || 0;

        // Population difference
        const diff = Math.abs(pop1 - pop2);

        // Relative size
        let relativeText = "—";
        if (pop1 > 0 && pop2 > 0) {
            if (pop1 >= pop2) {
                const percent = ((pop1 / pop2) * 100).toFixed(2);
                relativeText = `${name1} is ${percent}% the size of ${name2}.`;
            } else {
                const percent = ((pop2 / pop1) * 100).toFixed(2);
                relativeText = `${name2} is ${percent}% the size of ${name1}.`;
            }
        }

        // Update displays
        $('#display1').text(`${name1}: ${pop1.toLocaleString()}`);
        $('#display2').text(`${name2}: ${pop2.toLocaleString()}`);

        $('#popDiff').text(diff.toLocaleString());
        $('#relativeSize').text(relativeText);

        // Show stats section
        $('#statsSection').show();
    });
});
