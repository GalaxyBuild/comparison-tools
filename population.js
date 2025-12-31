let countryData = {};

$(document).ready(async function () {
    try {
        const response = await fetch('https://restcountries.com/v3.1/all?fields=name,population');
        const countries = await response.json();
        countries.sort((a, b) => a.name.common.localeCompare(b.name.common));

        const $country1 = $('#country1');
        const $country2 = $('#country2');

        countries.forEach(country => {
            const name = country.name.common;
            const population = country.population;
            const option = `<option value="${name}">${name}</option>`;
            $country1.append(option);
            $country2.append(option);
            countryData[name] = { population };
        });

        $country1.val('India');
        $country2.val('United States');

    } catch (error) {
        console.error('Error loading countries:', error);
        alert('Failed to load country data. Please check your internet connection.');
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