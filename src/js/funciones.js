// icon: success, error, warning, info, question
function showMessage(title, message = '', icon = 'info', allowEnterKey = true) {
    return Promise.resolve(
        Swal.fire({
            title: title,
            text: message,
            icon: icon,
            showCancelButton: false,
            confirmButtonText: "Ok",
            confirmButtonColor: '#0d6efd',
            allowEnterKey: allowEnterKey
        }).then((result) => { return result; })
    )
}

function showConfirmationMessage(title, message, icon, yesText = "Yes", noText = "No") {
    return Promise.resolve(
        Swal.fire({
            title: title,
            text: message,
            icon: icon,
            showCancelButton: true,
            confirmButtonColor: '#007bff',
            cancelButtonColor: '#dc3545',
            confirmButtonText: `${yesText} <i class="fa-regular fa-thumbs-up"></i>`,
            cancelButtonText: `${noText} <i class="fas fa-circle-xmark"></i>`
        }).then((result) => {
            if (result.isConfirmed) {
                return true; 
            } else {
                return false;
            }
        })
    )
}

function validarInputVacios(forulario){
    let cont=0
    $.each(forulario, function (i, d) {

        if($(d).val()=="" || $(d).val()== null){
            $(d).addClass("is-invalid").removeClass("is-valid")
            cont++;
        }else{
            $(d).removeClass("is-invalid").addClass("is-valid")
        }
    })
    
    if(cont>0){
        return false
    }else{
        return true
    }
}