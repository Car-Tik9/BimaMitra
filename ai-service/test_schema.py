
from information_extraction.policy_schema import PolicyInformation

policy = PolicyInformation(
    policy_number="SGHA-DEMO-2026-004218",
    insurer_name="Sampurna Gramin Health Assurance Ltd.",
    sum_insured="₹5,00,000",
    policy_period={
        "start_date": "01-01-2026",
        "end_date": "31-12-2026"
    },
    coverage=[
        {
            "name": "In-patient hospitalisation",
            "limit": "Up to available sum insured",
            "source_pages": [3]
        }
    ]
)

print(policy.model_dump_json(indent=4))
