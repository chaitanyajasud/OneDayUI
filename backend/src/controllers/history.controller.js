export function getHistory(request, response, next) {
  try {
    const { page, pageSize, ...filters } = request.validated.query;
    const result = listHistory({ filters, page, pageSize });
    sendSuccess(response, { ...result, page, pageSize }, 'History retrieved successfully.');
  } catch (error) {
    next(error);
  }
}