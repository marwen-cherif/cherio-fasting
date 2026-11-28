// Fixed time zone so the scheduling tests are deterministic on every machine and in CI.
module.exports = () => {
  process.env.TZ = 'Europe/Paris';
};
