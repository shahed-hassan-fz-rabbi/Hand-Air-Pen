export function classroomUpdateBatchDelay(lowBandwidth: boolean) {
  return lowBandwidth ? 100 : 32;
}
