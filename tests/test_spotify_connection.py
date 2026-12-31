
import requests
import json

URL = "https://charts-spotify-com-service.spotify.com/public/v0/charts"

print("\n===== SPOTIFY CHART DETAILS TEST =====")

try:
    response = requests.get(
        URL,
        headers={"User-Agent": "Mozilla/5.0"},
        timeout=30
    )

    response.raise_for_status()
    data = response.json()

    charts = data.get("chartEntryViewResponses", [])

    if charts:
        chart = charts[0]
        entries = chart.get("entries", [])

        print("\nCHART INFORMATION:")
        print(json.dumps({
            key: value
            for key, value in chart.items()
            if key != "entries"
        }, indent=2, ensure_ascii=False))

        if entries:
            print("\nFIRST SONG - COMPLETE DATA:")
            print(json.dumps(entries[0], indent=2, ensure_ascii=False))

            print("\nAVAILABLE FIELDS:")
            print("Chart fields:", list(chart.keys()))
            print("Entry fields:", list(entries[0].keys()))

    else:
        print("No chart data found.")

except Exception as error:
    print("[FAILED]", error)

print("\n===== TEST COMPLETE =====")
