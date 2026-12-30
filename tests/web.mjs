/* What stands in a `web` of the test files, given back the way a `get` gives it back. */
export const getFrom = (web) => async (url) => {
  const answer = web[url] || { status: 404 }
  return answer.status === 200 ? answer : { status: answer.status, moved: !!answer.location }
}
