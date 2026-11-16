"""Live smoke test for TremorLens extract, validate, transform, reconcile."""

from tremorlens.extract import fetch_emsc, fetch_usgs
from tremorlens.reconcile import compute_match_stats, reconcile
from tremorlens.transform import add_region_column, emsc_to_dataframe, flag_default_depth, usgs_to_dataframe
from tremorlens.validate import validate_emsc_events, validate_usgs_events

def main():
    print("Testing live FDSN APIs for 2024 (M >= 6.0)...")
    # Fetch 2024 with M >= 6.0 (approx 120 events)
    usgs_raw, _ = fetch_usgs(start_year=2024, end_year=2024, min_mag=6.0)
    emsc_raw, _ = fetch_emsc(start_year=2024, end_year=2024, min_mag=6.0)
    print(f"Fetched {len(usgs_raw)} USGS events and {len(emsc_raw)} EMSC events.")

    usgs_val, usgs_rej = validate_usgs_events(usgs_raw)
    emsc_val, emsc_rej = validate_emsc_events(emsc_raw)
    print(f"Validation: USGS valid={len(usgs_val)}, rej={len(usgs_rej)}")
    print(f"Validation: EMSC valid={len(emsc_val)}, rej={len(emsc_rej)}")

    usgs_df = flag_default_depth(add_region_column(usgs_to_dataframe(usgs_val)))
    emsc_df = flag_default_depth(add_region_column(emsc_to_dataframe(emsc_val)))

    reconciled = reconcile(usgs_df, emsc_df)
    stats = compute_match_stats(reconciled)

    print(f"Reconciled total rows: {len(reconciled)}")
    print(f"  Matched ('both'): {stats['n_both']}")
    print(f"  USGS only:        {stats['n_usgs_only']}")
    print(f"  EMSC only:        {stats['n_emsc_only']}")
    print(f"  Match rate:       {stats['match_rate_pct']}%")

    print("\nSample matched rows:")
    sample = reconciled[reconciled["source_label"] == "both"][
        ["time", "latitude", "longitude", "magnitude", "time_diff_s", "dist_km", "mag_diff"]
    ].head(3)
    print(sample.to_string(index=False))

    print("\nSMOKE TEST PASSED SUCCESSFULLY!")

if __name__ == "__main__":
    main()
