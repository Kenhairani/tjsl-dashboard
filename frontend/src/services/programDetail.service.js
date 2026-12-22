import api from './api';

export default {
  saveApplicant(programId, payload) {
    return api.put(`/programs/${programId}/applicant`, payload);
  },
  saveProposal(programId, payload) {
    return api.put(`/programs/${programId}/proposal`, payload);
  },
  saveRequest(programId, payload) {
    return api.put(`/programs/${programId}/request`, payload);
  },
  saveEvaluation(programId, payload) {
    return api.put(`/programs/${programId}/evaluation`, payload);
  },
  saveSignature(programId, payload) {
    return api.put(`/programs/${programId}/signature`, payload);
  },
};
