const mysql = require("mysql2");
const dbConfig = require("../config/config");
// constructor
const Supplier = function (supplier) {
    this.id = supplier.id;
    this.name = supplier.name;
    this.address = supplier.address;
    this.city = supplier.city;
    this.state = supplier.state;
    this.email = supplier.email;
    this.phone = supplier.phone;
};
// connecting on each request so the server will start without a db connection, plus
//   a simple mechanism enabling the app to recover from a momentary missing db connection
Supplier.dbConnect = () => {
    const connection = mysql.createConnection({
        host: dbConfig.APP_DB_HOST,
        user: dbConfig.APP_DB_USER,
        password: dbConfig.APP_DB_PASSWORD,
        database: dbConfig.APP_DB_NAME
    });
    connection.connect(error => {
        if (error) {
            console.log("Error connecting to Db")
            throw error;
        }
        console.log("Successfully connected to the database.");
    });
    return connection;
}

Supplier.create = (newSupplier, result) => {
    const dbConn = Supplier.dbConnect();
    dbConn.query("INSERT INTO students SET ?", newSupplier, (err, res) => {
        if (err) {
            console.log("error: ", err);
            result(err.code === "ER_DUP_ENTRY" ? {kind: "duplicate_email"} : err, null);
            return;
        }
        console.log("created supplier: ", {id: res.insertId, ...newSupplier});
        result(null, {id: res.insertId, ...newSupplier});
    });
};

Supplier.emailExists = (email, excludeId, result) => {
    const dbConn = Supplier.dbConnect();
    let query = "SELECT id FROM students WHERE LOWER(email) = LOWER(?)";
    const params = [email];

    if (excludeId !== undefined && excludeId !== null) {
        query += " AND id <> ?";
        params.push(excludeId);
    }

    dbConn.query(`${query} LIMIT 1`, params, (err, res) => {
        if (err) {
            console.log("error: ", err);
            result(err, null);
            return;
        }
        result(null, res.length > 0);
    });
};

Supplier.phoneExists = (phone, excludeId, result) => {
    const dbConn = Supplier.dbConnect();
    let query = "SELECT id FROM students WHERE phone = ?";
    const params = [phone];

    if (excludeId !== undefined && excludeId !== null) {
        query += " AND id <> ?";
        params.push(excludeId);
    }

    dbConn.query(`${query} LIMIT 1`, params, (err, res) => {
        if (err) {
            console.log("error: ", err);
            result(err, null);
            return;
        }
        result(null, res.length > 0);
    });
};

Supplier.findByCriteria = (filters, result) => {
    const dbConn = Supplier.dbConnect();
    const sortColumns = {
        name: "name",
        address: "address",
        city: "city",
        state: "state",
        email: "email",
        phone: "phone"
    };
    const conditions = [];
    const params = [];

    if (filters.search) {
        conditions.push(
            "(LOWER(name) LIKE LOWER(?) OR LOWER(address) LIKE LOWER(?) OR LOWER(city) LIKE LOWER(?) " +
            "OR LOWER(state) LIKE LOWER(?) OR LOWER(email) LIKE LOWER(?) OR LOWER(phone) LIKE LOWER(?))"
        );
        const searchPattern = `%${filters.search}%`;
        params.push(searchPattern, searchPattern, searchPattern, searchPattern, searchPattern, searchPattern);
    }

    if (filters.city) {
        conditions.push("LOWER(city) LIKE LOWER(?)");
        params.push(`%${filters.city}%`);
    }

    if (filters.state) {
        conditions.push("LOWER(state) = LOWER(?)");
        params.push(filters.state);
    }

    let whereClause = "";
    if (conditions.length)
        whereClause = ` WHERE ${conditions.join(" AND ")}`;

    const sortColumn = sortColumns[filters.sort] || sortColumns.name;
    const sortDirection = filters.direction === "desc" ? "DESC" : "ASC";

    dbConn.query(`SELECT COUNT(*) AS total FROM students${whereClause}`, params, (countErr, countRows) => {
        if (countErr) {
            console.log("error: ", countErr);
            result(countErr, null);
            return;
        }

        const total = countRows[0].total;
        const totalPages = Math.max(1, Math.ceil(total / filters.pageSize));
        const page = Math.min(filters.page, totalPages);
        const offset = (page - 1) * filters.pageSize;
        const query = `SELECT * FROM students${whereClause} ORDER BY ${sortColumn} ${sortDirection} LIMIT ? OFFSET ?`;

        dbConn.query(query, [...params, filters.pageSize, offset], (err, res) => {
            if (err) {
                console.log("error: ", err);
                result(err, null);
                return;
            }
            result(null, res, total, page);
        });
    });
};

Supplier.getDashboardStats = result => {
    const dbConn = Supplier.dbConnect();
    dbConn.query(
        "SELECT COUNT(*) AS totalStudents, COUNT(DISTINCT city) AS citiesCovered, " +
        "COUNT(DISTINCT state) AS statesRepresented FROM students",
        (err, res) => {
            if (err) {
                console.log("error: ", err);
                result(err, null);
                return;
            }
            result(null, res[0]);
        }
    );
};

Supplier.findById = (supplierId, result) => {
    const dbConn = Supplier.dbConnect();
    dbConn.query(`SELECT * FROM students WHERE id = ${supplierId}`, (err, res) => {
        if (err) {
            console.log("error: ", err);
            result(err, null);
            return;
        }
        if (res.length) {
            console.log("found supplier: ", res[0]);
            result(null, res[0]);
            return;
        }
        result({kind: "not_found"}, null);
    });
};

Supplier.updateById = (id, supplier, result) => {
    const dbConn = Supplier.dbConnect();
    dbConn.query(
        "UPDATE students SET name = ?, city = ?, address = ?, email = ?, phone = ?, state = ? WHERE id = ?",
        [supplier.name, supplier.city, supplier.address, supplier.email, supplier.phone, supplier.state, id],
        (err, res) => {
            if (err) {
                console.log("error: ", err);
                result(err.code === "ER_DUP_ENTRY" ? {kind: "duplicate_email"} : err, null);
                return;
            }
            if (res.affectedRows === 0) {
                result({kind: "not_found"}, null);
                return;
            }
            console.log("updated supplier: ", {id: id, ...supplier});
            result(null, {id: id, ...supplier});
        }
    );
};

Supplier.delete = (id, result) => {
    const dbConn = Supplier.dbConnect();
    dbConn.query("DELETE FROM students WHERE id = ?", id, (err, res) => {
        if (err) {
            console.log("error: ", err);
            result(err, null);
            return;
        }
        if (res.affectedRows === 0) {
            result({kind: "not_found"}, null);
            return;
        }
        console.log("deleted student with id: ", id);
        result(null, res);
    });
};

Supplier.deleteMany = (ids, result) => {
    const dbConn = Supplier.dbConnect();
    const placeholders = ids.map(() => "?").join(", ");
    dbConn.query(`DELETE FROM students WHERE id IN (${placeholders})`, ids, (err, res) => {
        if (err) {
            console.log("error: ", err);
            result(err, null);
            return;
        }
        console.log(`deleted ${res.affectedRows} selected students`);
        result(null, res);
    });
};

Supplier.removeAll = result => {
    const dbConn = Supplier.dbConnect();
    dbConn.query("DELETE FROM students", (err, res) => {
        if (err) {
            console.log("error: ", err);
            result(err, null);
            return;
        }
        console.log(`deleted ${res.affectedRows} students`);
        result(null, res);
    });
};

module.exports = Supplier;