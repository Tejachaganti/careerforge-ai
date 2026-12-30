"use strict";

const { GreenhouseProvider } = require("./greenhouseProvider");
const { LeverProvider } = require("./leverProvider");
const { AshbyProvider } = require("./ashbyProvider");
const { SmartRecruitersProvider } = require("./smartRecruitersProvider");
const { WorkdayProvider } = require("./workdayProvider");
const { AdzunaProvider } = require("./adzunaProvider");
const {
  OFFICIAL_EMPLOYER_REGISTRY,
  listOfficialEmployers,
  findRegistryEmployerByBoard,
  findRegistryEmployerByCompany,
  normalizeCompanyName,
} = require("./officialEmployerRegistry");

module.exports = {
  GreenhouseProvider,
  LeverProvider,
  AshbyProvider,
  SmartRecruitersProvider,
  WorkdayProvider,
  AdzunaProvider,
  OFFICIAL_EMPLOYER_REGISTRY,
  listOfficialEmployers,
  findRegistryEmployerByBoard,
  findRegistryEmployerByCompany,
  normalizeCompanyName,
};
