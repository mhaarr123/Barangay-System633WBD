import test from "node:test";
import assert from "node:assert/strict";
import { prepareSqlForRestore } from "../backup/backupService.js";

test("restore removes MariaDB trigger definers without changing trigger bodies", () => {
  const dump = Buffer.from(
    "DELIMITER ;;\n" +
    "/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `set_position` BEFORE INSERT ON `users` FOR EACH ROW BEGIN\n" +
    "  SET NEW.position = 'Barangay Resident';\n" +
    "END */;;\nDELIMITER ;\n",
    "utf8"
  );
  const result = prepareSqlForRestore(dump);
  assert.equal(result.removedDefiners, 1);
  assert.match(result.sql.toString(), /CREATE\*\/\s+\/\*!50003 TRIGGER/);
  assert.match(result.sql.toString(), /SET NEW\.position/);
  assert.doesNotMatch(result.sql.toString(), /DEFINER=`root`/);
});

test("restore leaves data and SQL security mode unchanged", () => {
  const dump = Buffer.from(
    "INSERT INTO notes VALUES ('DEFINER=`root`@`localhost`', 'Café');\n" +
    "CREATE ALGORITHM=UNDEFINED DEFINER=`root`@`localhost` SQL SECURITY DEFINER VIEW `notes_view` AS SELECT 'DEFINER=`root`@`localhost`' AS note;\n",
    "utf8"
  );
  const result = prepareSqlForRestore(dump);
  assert.equal(result.removedDefiners, 1);
  assert.match(result.sql.toString(), /SQL SECURITY DEFINER VIEW/);
  assert.match(result.sql.toString(), /SELECT 'DEFINER=`root`@`localhost`'/);
  assert.match(result.sql.toString(), /INSERT INTO notes VALUES \('DEFINER=`root`@`localhost`', 'Café'\)/);
});
