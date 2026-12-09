
from typing import Optional
from pydantic import BaseModel, Field


class PolicyPeriod(BaseModel):
    start_date: Optional[str] = None
    end_date: Optional[str] = None


class CoverageItem(BaseModel):
    name: str
    description: Optional[str] = None
    limit: Optional[str] = None
    waiting_period: Optional[str] = None
    source_pages: list[int] = Field(default_factory=list)


class WaitingPeriod(BaseModel):
    condition: str
    duration: Optional[str] = None
    description: Optional[str] = None
    source_pages: list[int] = Field(default_factory=list)


class Exclusion(BaseModel):
    name: str
    description: Optional[str] = None
    source_pages: list[int] = Field(default_factory=list)


class ClaimCondition(BaseModel):
    condition: str
    description: Optional[str] = None
    source_pages: list[int] = Field(default_factory=list)


class PolicyInformation(BaseModel):
    policy_number: Optional[str] = None
    insurer_name: Optional[str] = None
    product_name: Optional[str] = None

    policyholder_name: Optional[str] = None
    insured_members: list[str] = Field(default_factory=list)

    policy_period: PolicyPeriod = Field(
        default_factory=PolicyPeriod
    )

    sum_insured: Optional[str] = None
    premium: Optional[str] = None
    policy_type: Optional[str] = None

    coverage: list[CoverageItem] = Field(
        default_factory=list
    )

    waiting_periods: list[WaitingPeriod] = Field(
        default_factory=list
    )

    exclusions: list[Exclusion] = Field(
        default_factory=list
    )

    claim_conditions: list[ClaimCondition] = Field(
        default_factory=list
    )

    source_pages: list[int] = Field(
        default_factory=list
    )
