const isValidScheduleDate = (dateStr) => {
  const date = new Date(dateStr);
  return !isNaN(date.getTime()) && date > new Date();
};

const formatScheduleDate = (date) => date.toLocaleString();

module.exports = { isValidScheduleDate, formatScheduleDate };